// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {DustSweeper} from "../src/DustSweeper.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {IWETH} from "../src/interfaces/IWETH.sol";
import {IPermit2} from "../src/interfaces/IPermit2.sol";

interface Vm {
    function prank(address msgSender) external;
    function startPrank(address msgSender) external;
    function stopPrank() external;
    function deal(address who, uint256 newBalance) external;
    function expectRevert(bytes calldata revertData) external;
}

contract MockERC20 is IERC20 {
    string public symbol;
    uint8 public immutable override decimals;
    mapping(address => uint256) public override balanceOf;
    mapping(address => mapping(address => uint256)) public override allowance;

    constructor(string memory sym, uint8 dec) {
        symbol = sym;
        decimals = dec;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external virtual override returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external virtual override returns (bool) {
        require(balanceOf[msg.sender] >= amount, "BalLow");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external virtual override returns (bool) {
        require(balanceOf[from] >= amount, "BalLow");
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "AllowLow");
        if (allowed != type(uint256).max) {
            allowance[from][msg.sender] = allowed - amount;
        }
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract MockWETH is MockERC20, IWETH {
    constructor() MockERC20("WETH", 18) {}

    receive() external payable {
        deposit();
    }

    function deposit() public payable override {
        balanceOf[msg.sender] += msg.value;
    }

    function withdraw(uint256 wad) external override {
        require(balanceOf[msg.sender] >= wad, "WethBalLow");
        balanceOf[msg.sender] -= wad;
        (bool ok, ) = msg.sender.call{value: wad}("");
        require(ok, "UnwrapFail");
    }
}

contract MockRouter {
    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut) external {
        require(IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn), "RouterInFail");
        require(IERC20(tokenOut).transfer(msg.sender, amountOut), "RouterOutFail");
    }

    function failingSwap() external pure {
        revert("HoneypotBlocked");
    }
}

contract MockPermit2 is IPermit2 {
    function permitBatchTransferFrom(
        PermitBatchTransferFrom memory permit,
        SignatureTransferDetails[] calldata transferDetails,
        address owner,
        bytes calldata
    ) external override {
        require(block.timestamp <= permit.deadline, "PermitExpired");
        require(permit.permitted.length == transferDetails.length, "PermitLenMismatch");
        for (uint256 i = 0; i < permit.permitted.length; i++) {
            require(transferDetails[i].requestedAmount <= permit.permitted[i].amount, "ExceedsPermit");
            require(
                IERC20(permit.permitted[i].token).transferFrom(
                    owner,
                    transferDetails[i].to,
                    transferDetails[i].requestedAmount
                ),
                "Permit2TransferFail"
            );
        }
    }
}

contract DustSweeperTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant USER = address(0x1111);
    address private constant TREASURY = address(0x9999);
    uint16 private constant FEE_BPS = 150; // 1.50%

    MockWETH private weth;
    MockERC20 private usdc;
    MockERC20 private dustA;
    MockERC20 private dustB;
    MockERC20 private scamToken;
    MockRouter private router;
    MockPermit2 private permit2;
    DustSweeper private sweeper;

    function setUp() public {
        weth = new MockWETH();
        usdc = new MockERC20("USDC", 6);
        dustA = new MockERC20("DEGEN", 18);
        dustB = new MockERC20("BRETT", 18);
        scamToken = new MockERC20("SCAM", 18);
        router = new MockRouter();
        permit2 = new MockPermit2();

        sweeper = new DustSweeper(
            address(router),
            address(weth),
            address(permit2),
            TREASURY,
            FEE_BPS
        );

        // Seed router with output liquidity (USDC + ETH-backed WETH)
        usdc.mint(address(router), 100_000e6);
        vm.deal(address(this), 100 ether);
        weth.deposit{value: 50 ether}();
        require(weth.transfer(address(router), 50 ether), "SeedWethFail");

        // Give user dust tokens
        dustA.mint(USER, 100e18);
        dustB.mint(USER, 200e18);
        scamToken.mint(USER, 500e18);
    }

    function test_SweepBatch_ToUSDC_SplitsFeeExactly() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        dustB.approve(address(sweeper), 200e18);

        DustSweeper.SwapOrder[] memory orders = new DustSweeper.SwapOrder[](2);
        orders[0] = DustSweeper.SwapOrder({
            tokenIn: address(dustA),
            amountIn: 100e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(
                MockRouter.swap.selector,
                address(dustA),
                address(usdc),
                100e18,
                10e6
            )
        });
        orders[1] = DustSweeper.SwapOrder({
            tokenIn: address(dustB),
            amountIn: 200e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(
                MockRouter.swap.selector,
                address(dustB),
                address(usdc),
                200e18,
                20e6
            )
        });

        // Total gross = 30 USDC, 1.50% fee = 0.45 USDC, net = 29.55 USDC
        (uint256 netOut, uint256 feeAmount) = sweeper.sweepBatch(orders, address(usdc), 29_550_000, false);
        vm.stopPrank();

        require(feeAmount == 450_000, "WrongFee");
        require(netOut == 29_550_000, "WrongNet");
        require(usdc.balanceOf(TREASURY) == 450_000, "TreasuryNotPaid");
        require(usdc.balanceOf(USER) == 29_550_000, "UserNotPaid");
    }

    function test_SweepBatch_UnwrapToNativeETH() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);

        DustSweeper.SwapOrder[] memory orders = new DustSweeper.SwapOrder[](1);
        orders[0] = DustSweeper.SwapOrder({
            tokenIn: address(dustA),
            amountIn: 100e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(
                MockRouter.swap.selector,
                address(dustA),
                address(weth),
                100e18,
                1 ether
            )
        });

        uint256 userEthBefore = USER.balance;

        (uint256 netOut, uint256 feeAmount) = sweeper.sweepBatch(orders, address(weth), 0.985 ether, true);
        vm.stopPrank();

        require(feeAmount == 0.015 ether, "WrongEthFee");
        require(netOut == 0.985 ether, "WrongEthNet");
        // Protocol fee is paid in WETH so a recipient that cannot receive ETH never blocks payouts.
        require(weth.balanceOf(TREASURY) == 0.015 ether, "TreasuryWethMissing");
        require(USER.balance - userEthBefore == 0.985 ether, "UserEthMissing");
        require(address(sweeper).balance == 0, "LeftoverEthInSweeper");
        require(weth.balanceOf(address(sweeper)) == 0, "LeftoverWethInSweeper");
    }

    function test_SweepBatch_SkipsFailingHoneypotAndRefundsUser() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        scamToken.approve(address(sweeper), 500e18);

        DustSweeper.SwapOrder[] memory orders = new DustSweeper.SwapOrder[](2);
        orders[0] = DustSweeper.SwapOrder({
            tokenIn: address(scamToken),
            amountIn: 500e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(MockRouter.failingSwap.selector)
        });
        orders[1] = DustSweeper.SwapOrder({
            tokenIn: address(dustA),
            amountIn: 100e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(
                MockRouter.swap.selector,
                address(dustA),
                address(usdc),
                100e18,
                10e6
            )
        });

        (uint256 netOut, uint256 feeAmount) = sweeper.sweepBatch(orders, address(usdc), 9_850_000, false);
        vm.stopPrank();

        require(netOut == 9_850_000, "GoodSwapFailed");
        require(feeAmount == 150_000, "WrongFeeOnPartial");
        // Failing scam token must be fully refunded to user!
        require(scamToken.balanceOf(USER) == 500e18, "ScamTokenNotRefunded");
        require(scamToken.balanceOf(address(sweeper)) == 0, "ScamTokenStuck");
        // Allowance to router must be reset to 0
        require(scamToken.allowance(address(sweeper), address(router)) == 0, "AllowanceNotCleared");
    }

    function test_SweepBatch_RevertsOnSlippageExceeded() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);

        DustSweeper.SwapOrder[] memory orders = new DustSweeper.SwapOrder[](1);
        orders[0] = DustSweeper.SwapOrder({
            tokenIn: address(dustA),
            amountIn: 100e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(
                MockRouter.swap.selector,
                address(dustA),
                address(usdc),
                100e18,
                10e6
            )
        });

        vm.expectRevert(bytes("SlippageExceeded"));
        sweeper.sweepBatch(orders, address(usdc), 9_900_000, false);
        vm.stopPrank();
    }

    function test_SweepBatch_RevertsWhenAllSwapsFail() public {
        vm.startPrank(USER);
        scamToken.approve(address(sweeper), 500e18);

        DustSweeper.SwapOrder[] memory orders = new DustSweeper.SwapOrder[](1);
        orders[0] = DustSweeper.SwapOrder({
            tokenIn: address(scamToken),
            amountIn: 500e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(MockRouter.failingSwap.selector)
        });

        vm.expectRevert(bytes("AllSwapsFailed"));
        sweeper.sweepBatch(orders, address(usdc), 1, false);
        vm.stopPrank();
    }

    function test_SweepWithPermit2_Succeeds() public {
        vm.startPrank(USER);
        // User has pre-approved Permit2 once (typical Uniswap user)
        dustA.approve(address(permit2), type(uint256).max);
        dustB.approve(address(permit2), type(uint256).max);

        IPermit2.TokenPermissions[] memory perms = new IPermit2.TokenPermissions[](2);
        perms[0] = IPermit2.TokenPermissions({token: address(dustA), amount: 100e18});
        perms[1] = IPermit2.TokenPermissions({token: address(dustB), amount: 200e18});

        IPermit2.PermitBatchTransferFrom memory permit = IPermit2.PermitBatchTransferFrom({
            permitted: perms,
            nonce: 42,
            deadline: block.timestamp + 300
        });

        DustSweeper.SwapOrder[] memory orders = new DustSweeper.SwapOrder[](2);
        orders[0] = DustSweeper.SwapOrder({
            tokenIn: address(dustA),
            amountIn: 100e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(
                MockRouter.swap.selector,
                address(dustA),
                address(usdc),
                100e18,
                10e6
            )
        });
        orders[1] = DustSweeper.SwapOrder({
            tokenIn: address(dustB),
            amountIn: 200e18,
            minAmountOut: 0,
            swapData: abi.encodeWithSelector(
                MockRouter.swap.selector,
                address(dustB),
                address(usdc),
                200e18,
                20e6
            )
        });

        (uint256 netOut, uint256 feeAmount) = sweeper.sweepWithPermit2(
            permit,
            hex"1234",
            orders,
            address(usdc),
            29_550_000,
            false
        );
        vm.stopPrank();

        require(netOut == 29_550_000, "Permit2WrongNet");
        require(feeAmount == 450_000, "Permit2WrongFee");
        require(usdc.balanceOf(USER) == 29_550_000, "Permit2UserNotPaid");
    }

    function test_Constructor_RejectsExcessiveFeeOrZeroAddresses() public {
        vm.expectRevert(bytes("FeeTooHigh"));
        new DustSweeper(address(router), address(weth), address(permit2), TREASURY, 501);

        vm.expectRevert(bytes("ZeroAddress"));
        new DustSweeper(address(0), address(weth), address(permit2), TREASURY, 150);
    }

    function test_ContractHoldsZeroBalanceAfterSweep() public {
        test_SweepBatch_ToUSDC_SplitsFeeExactly();
        require(usdc.balanceOf(address(sweeper)) == 0, "LeftoverUsdc");
        require(weth.balanceOf(address(sweeper)) == 0, "LeftoverWeth");
        require(dustA.balanceOf(address(sweeper)) == 0, "LeftoverDustA");
        require(dustB.balanceOf(address(sweeper)) == 0, "LeftoverDustB");
        require(address(sweeper).balance == 0, "LeftoverEth");
    }
}
