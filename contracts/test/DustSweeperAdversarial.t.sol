// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {DustSweeper} from "../src/DustSweeper.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {IPermit2} from "../src/interfaces/IPermit2.sol";
import {MockERC20, MockWETH, MockPermit2} from "./DustSweeper.t.sol";

interface VmCheats {
    function startPrank(address msgSender) external;
    function stopPrank() external;
    function deal(address who, uint256 newBalance) external;
    function expectRevert(bytes calldata revertData) external;
    function expectEmit(bool checkTopic1, bool checkTopic2, bool checkTopic3, bool checkData) external;
}

/// transferFrom moves funds but returns 1 byte of return data (not an ABI-encoded bool).
contract MalformedReturnToken is MockERC20 {
    constructor() MockERC20("BAD", 18) {}

    function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        assembly {
            mstore(0, 0x0100000000000000000000000000000000000000000000000000000000000000)
            return(0, 1)
        }
    }
}

/// balanceOf reports a phantom 1 wei until the first transferFrom, then 0.
contract PhantomBalanceToken {
    bool public moved;

    function balanceOf(address) external view returns (uint256) {
        return moved ? 0 : 1;
    }

    function transferFrom(address, address, uint256) external returns (bool) {
        moved = true;
        return true;
    }

    function approve(address, uint256) external pure returns (bool) {
        return true;
    }

    function transfer(address, uint256) external pure returns (bool) {
        return true;
    }
}

/// Returns false for any transfer out of `blockedSender` or into `blockedRecipient`.
contract BlocklistToken is MockERC20 {
    address public blockedSender;
    address public blockedRecipient;

    constructor(string memory sym, uint8 dec) MockERC20(sym, dec) {}

    function setBlocked(address sender, address recipient) external {
        blockedSender = sender;
        blockedRecipient = recipient;
    }

    function transfer(address to, uint256 amount) external override returns (bool) {
        if (msg.sender == blockedSender || to == blockedRecipient) return false;
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract AdversarialRouter {
    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut) external {
        require(IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn), "in");
        require(IERC20(tokenOut).transfer(msg.sender, amountOut), "out");
    }

    /// Pulls the full input but sends most of the output to `thief`.
    function skim(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 toCaller,
        address thief,
        uint256 toThief
    ) external {
        require(IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn), "in");
        require(IERC20(tokenOut).transfer(msg.sender, toCaller), "out1");
        require(IERC20(tokenOut).transfer(thief, toThief), "out2");
    }

    /// Delivers the output straight to `recipient` instead of the caller.
    function swapTo(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut, address recipient)
        external
    {
        require(IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn), "in");
        require(IERC20(tokenOut).transfer(recipient, amountOut), "out");
    }

    function failingSwap() external pure {
        revert("nope");
    }

    /// Succeeds but returns `size` bytes of return data.
    function returnBomb(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut, uint256 size)
        external
    {
        require(IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn), "in");
        require(IERC20(tokenOut).transfer(msg.sender, amountOut), "out");
        assembly {
            return(0, size)
        }
    }
}

contract NoReceive {}

/// Burns all forwarded gas in `approve` (direct token call) or in `transferFrom` when pulled by `burnFor`.
contract GasBurnerToken is MockERC20 {
    bool public burnOnApprove;
    address public burnFor;

    constructor(bool onApprove, address spender) MockERC20("BURN", 18) {
        burnOnApprove = onApprove;
        burnFor = spender;
    }

    function approve(address spender, uint256 amount) external override returns (bool) {
        if (burnOnApprove) {
            while (true) {}
        }
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external override returns (bool) {
        if (msg.sender == burnFor) {
            while (true) {}
        }
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

/// balanceOf always reverts while transfers still move internal balances.
contract BrokenBalanceOfToken {
    mapping(address => uint256) public internalBal;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        internalBal[to] += amount;
    }

    function balanceOf(address) external pure returns (uint256) {
        revert("BrokenBalanceOf");
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(internalBal[msg.sender] >= amount, "BalLow");
        internalBal[msg.sender] -= amount;
        internalBal[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(internalBal[from] >= amount, "BalLow");
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "AllowLow");
        if (allowed != type(uint256).max) {
            allowance[from][msg.sender] = allowed - amount;
        }
        internalBal[from] -= amount;
        internalBal[to] += amount;
        return true;
    }
}

/// transferFrom succeeds as a 0-delta no-op (e.g., 100% fee / rounding-to-zero).
contract ZeroDeltaPullToken is MockERC20 {
    constructor() MockERC20("ZERO", 18) {}

    function transferFrom(address, address, uint256) external pure override returns (bool) {
        return true;
    }
}

contract DustSweeperAdversarialTest {
    VmCheats private constant vm = VmCheats(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant USER = address(0x1111);
    address private constant TREASURY = address(0x9999);
    address private constant THIEF = address(0xBAD);

    event RefundFailed(address indexed user, address indexed tokenIn, uint256 amount);
    event FeeWaived(address indexed tokenOut, uint256 feeAmount);

    MockWETH private weth;
    MockERC20 private usdc;
    MockERC20 private dustA;
    MockERC20 private dustB;
    AdversarialRouter private router;
    MockPermit2 private permit2;
    DustSweeper private sweeper;

    function setUp() public {
        weth = new MockWETH();
        usdc = new MockERC20("USDC", 6);
        dustA = new MockERC20("DEGEN", 18);
        dustB = new MockERC20("BRETT", 18);
        router = new AdversarialRouter();
        permit2 = new MockPermit2();
        sweeper = new DustSweeper(address(router), address(weth), address(permit2), TREASURY, 150);

        usdc.mint(address(router), 1_000_000e6);
        vm.deal(address(this), 100 ether);
        weth.deposit{value: 50 ether}();
        require(weth.transfer(address(router), 50 ether), "SeedWethFail");

        dustA.mint(USER, 100e18);
        dustB.mint(USER, 1000e18);
    }

    function _order(address tokenIn, uint256 amountIn, uint256 minOut, bytes memory data)
        internal
        pure
        returns (DustSweeper.SwapOrder memory)
    {
        return DustSweeper.SwapOrder({tokenIn: tokenIn, amountIn: amountIn, minAmountOut: minOut, swapData: data});
    }

    function _swap(address tIn, address tOut, uint256 aIn, uint256 aOut) internal pure returns (bytes memory) {
        return abi.encodeWithSelector(AdversarialRouter.swap.selector, tIn, tOut, aIn, aOut);
    }

    function test_SkimmingRouteBelowMinOutIsRolledBackAndRefunded() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        dustB.approve(address(sweeper), 1000e18);

        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(
            address(dustB),
            1000e18,
            99e6,
            abi.encodeWithSelector(
                AdversarialRouter.skim.selector, address(dustB), address(usdc), 1000e18, 1, THIEF, 100e6
            )
        );
        o[1] = _order(address(dustA), 100e18, 10e6, _swap(address(dustA), address(usdc), 100e18, 10e6));
        (uint256 netOut,) = sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();

        require(usdc.balanceOf(THIEF) == 0, "thief was paid");
        require(dustB.balanceOf(USER) == 1000e18, "skimmed token not refunded");
        require(netOut == 9_850_000, "honest order missing");
        require(dustB.allowance(address(sweeper), address(router)) == 0, "allowance left");
    }

    function test_MinAmountOutIsEnforcedPerOrder() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](1);
        o[0] = _order(address(dustA), 100e18, 10e6 + 1, _swap(address(dustA), address(usdc), 100e18, 10e6));
        vm.expectRevert(bytes("AllSwapsFailed"));
        sweeper.sweepBatch(o, address(usdc), 0, false);

        o[0].minAmountOut = 10e6;
        (uint256 netOut,) = sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();
        require(netOut == 9_850_000, "exact min should pass");
    }

    function test_DirectRecipientRouteIsRolledBackSoFeeCannotBeBypassed() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        dustB.approve(address(sweeper), 1000e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(dustA), 100e18, 0, _swap(address(dustA), address(usdc), 100e18, 10e6));
        o[1] = _order(
            address(dustB),
            1000e18,
            0,
            abi.encodeWithSelector(AdversarialRouter.swapTo.selector, address(dustB), address(usdc), 1000e18, 100e6, USER)
        );
        sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();

        require(usdc.balanceOf(USER) == 9_850_000, "bypass output delivered");
        require(dustB.balanceOf(USER) == 1000e18, "bypass input not refunded");
        require(usdc.balanceOf(TREASURY) == 150_000, "fee missing");
    }

    function test_MalformedReturnTokenIsSkippedAndRefunded() public {
        MalformedReturnToken bad = new MalformedReturnToken();
        bad.mint(USER, 1e18);
        vm.startPrank(USER);
        bad.approve(address(sweeper), 1e18);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(bad), 1e18, 0, _swap(address(bad), address(usdc), 1e18, 1e6));
        o[1] = _order(address(dustA), 100e18, 0, _swap(address(dustA), address(usdc), 100e18, 10e6));
        (uint256 netOut,) = sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();

        require(netOut == 9_850_000, "honest order missing");
        require(bad.balanceOf(USER) == 1e18, "malformed token not refunded");
        require(bad.balanceOf(address(sweeper)) == 0, "malformed token stranded");
    }

    function test_ShrinkingBalanceTokenIsSkippedWithoutUnderflow() public {
        PhantomBalanceToken ph = new PhantomBalanceToken();
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(ph), 1e18, 0, hex"01");
        o[1] = _order(address(dustA), 100e18, 0, _swap(address(dustA), address(usdc), 100e18, 10e6));
        (uint256 netOut,) = sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();
        require(netOut == 9_850_000, "honest order missing");
    }

    function _returnBombOrder(uint256 size) internal view returns (DustSweeper.SwapOrder memory) {
        return _order(
            address(dustA),
            100e18,
            10e6,
            abi.encodeWithSelector(
                AdversarialRouter.returnBomb.selector, address(dustA), address(usdc), 100e18, 10e6, size
            )
        );
    }

    function test_LargeRouterReturnDataIsNotCopied() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](1);
        o[0] = _returnBombOrder(300_000);
        (uint256 netOut,) = sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();
        require(netOut == 9_850_000, "large-return route failed");
    }

    function test_RouteExceedingSwapGasBudgetIsSkippedAndRefunded() public {
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        dustB.approve(address(sweeper), 1000e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _returnBombOrder(1_000_000); // memory expansion alone exceeds SWAP_STEP_GAS
        o[1] = _order(address(dustB), 1000e18, 0, _swap(address(dustB), address(usdc), 1000e18, 20e6));
        (uint256 netOut,) = sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();
        require(netOut == 19_700_000, "honest order missing");
        require(dustA.balanceOf(USER) == 100e18, "gas-heavy route input not refunded");
    }

    function test_Permit2RejectsTokenOutAsInput() public {
        usdc.mint(USER, 1e6);
        vm.startPrank(USER);
        usdc.approve(address(permit2), type(uint256).max);
        dustA.approve(address(permit2), type(uint256).max);
        IPermit2.TokenPermissions[] memory p = new IPermit2.TokenPermissions[](2);
        p[0] = IPermit2.TokenPermissions(address(usdc), 1e6);
        p[1] = IPermit2.TokenPermissions(address(dustA), 100e18);
        IPermit2.PermitBatchTransferFrom memory permit = IPermit2.PermitBatchTransferFrom(p, 1, block.timestamp + 1);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(usdc), 1e6, 0, hex"01");
        o[1] = _order(address(dustA), 100e18, 0, _swap(address(dustA), address(usdc), 100e18, 10e6));
        vm.expectRevert(bytes("TokenInIsTokenOut"));
        sweeper.sweepWithPermit2(permit, hex"", o, address(usdc), 0, false);
        vm.stopPrank();
    }

    function test_Permit2RejectsDuplicateTokens() public {
        vm.startPrank(USER);
        dustA.approve(address(permit2), type(uint256).max);
        IPermit2.TokenPermissions[] memory p = new IPermit2.TokenPermissions[](2);
        p[0] = IPermit2.TokenPermissions(address(dustA), 50e18);
        p[1] = IPermit2.TokenPermissions(address(dustA), 50e18);
        IPermit2.PermitBatchTransferFrom memory permit = IPermit2.PermitBatchTransferFrom(p, 1, block.timestamp + 1);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(dustA), 50e18, 0, _swap(address(dustA), address(usdc), 50e18, 5e6));
        o[1] = _order(address(dustA), 50e18, 0, _swap(address(dustA), address(usdc), 50e18, 5e6));
        vm.expectRevert(bytes("DuplicateToken"));
        sweeper.sweepWithPermit2(permit, hex"", o, address(usdc), 0, false);
        vm.stopPrank();
    }

    function test_Permit2PartialRouteRefundsLeftoverAndClearsAllowance() public {
        vm.startPrank(USER);
        dustA.approve(address(permit2), type(uint256).max);
        IPermit2.TokenPermissions[] memory p = new IPermit2.TokenPermissions[](1);
        p[0] = IPermit2.TokenPermissions(address(dustA), 100e18);
        IPermit2.PermitBatchTransferFrom memory permit = IPermit2.PermitBatchTransferFrom(p, 1, block.timestamp + 1);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](1);
        // Route only consumes half of the input.
        o[0] = _order(address(dustA), 100e18, 5e6, _swap(address(dustA), address(usdc), 50e18, 5e6));
        sweeper.sweepWithPermit2(permit, hex"", o, address(usdc), 0, false);
        vm.stopPrank();

        require(dustA.balanceOf(USER) == 50e18, "leftover not refunded");
        require(dustA.balanceOf(address(sweeper)) == 0, "leftover stranded");
        require(dustA.allowance(address(sweeper), address(router)) == 0, "allowance left");
    }

    function test_FeeIsPaidInWethWhenRecipientCannotReceiveEth() public {
        address noReceive = address(new NoReceive());
        DustSweeper s2 = new DustSweeper(address(router), address(weth), address(permit2), noReceive, 150);
        vm.startPrank(USER);
        dustA.approve(address(s2), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](1);
        o[0] = _order(address(dustA), 100e18, 0, _swap(address(dustA), address(weth), 100e18, 1 ether));
        uint256 ethBefore = USER.balance;
        (uint256 netOut, uint256 fee) = s2.sweepBatch(o, address(weth), 0, true);
        vm.stopPrank();

        require(fee == 0.015 ether && netOut == 0.985 ether, "wrong split");
        require(weth.balanceOf(noReceive) == 0.015 ether, "fee not paid in WETH");
        require(USER.balance - ethBefore == 0.985 ether, "user ETH missing");
        require(address(s2).balance == 0 && weth.balanceOf(address(s2)) == 0, "residual");
    }

    function test_FeeIsWaivedWhenRecipientIsBlockedByTokenOut() public {
        BlocklistToken stable = new BlocklistToken("USDB", 6);
        stable.setBlocked(address(0), TREASURY);
        stable.mint(address(router), 100e6);
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](1);
        o[0] = _order(address(dustA), 100e18, 0, _swap(address(dustA), address(stable), 100e18, 10e6));
        vm.expectEmit(true, false, false, true);
        emit FeeWaived(address(stable), 150_000);
        (uint256 netOut, uint256 fee) = sweeper.sweepBatch(o, address(stable), 0, false);
        vm.stopPrank();

        require(fee == 0 && netOut == 10e6, "fee not waived");
        require(stable.balanceOf(USER) == 10e6, "user not paid in full");
    }

    function test_FailedRefundEmitsRefundFailed() public {
        BlocklistToken blk = new BlocklistToken("BLOCK", 18);
        blk.setBlocked(address(sweeper), address(0));
        blk.mint(USER, 7e18);
        vm.startPrank(USER);
        blk.approve(address(sweeper), 7e18);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(blk), 7e18, 0, abi.encodeWithSelector(AdversarialRouter.failingSwap.selector));
        o[1] = _order(address(dustA), 100e18, 0, _swap(address(dustA), address(usdc), 100e18, 10e6));
        vm.expectEmit(true, true, false, true);
        emit RefundFailed(USER, address(blk), 7e18);
        sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();
    }

    function _sweepWithGasBurner(GasBurnerToken burner) internal {
        burner.mint(USER, 5e18);
        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(burner), 5e18, 0, _swap(address(burner), address(usdc), 5e18, 1e6));
        o[1] = _order(address(dustA), 100e18, 10e6, _swap(address(dustA), address(usdc), 100e18, 10e6));
        (bool ok, bytes memory ret) = address(sweeper).call{gas: 8_000_000}(
            abi.encodeWithSelector(DustSweeper.sweepBatch.selector, o, address(usdc), uint256(0), false)
        );
        vm.stopPrank();
        require(ok, "batch starved by gas burner");
        (uint256 netOut,) = abi.decode(ret, (uint256, uint256));
        require(netOut == 9_850_000, "honest order missing");
    }

    function test_GasBurningTokenCallCannotStarveBatch() public {
        GasBurnerToken burner = new GasBurnerToken(false, address(sweeper));
        _sweepWithGasBurner(burner);
        require(burner.balanceOf(USER) == 5e18, "burner tokens not left with user");
    }

    function test_GasBurningRouteCannotStarveBatch() public {
        GasBurnerToken burner = new GasBurnerToken(false, address(router));
        vm.startPrank(USER);
        burner.approve(address(sweeper), 5e18);
        vm.stopPrank();
        _sweepWithGasBurner(burner);
        require(burner.balanceOf(USER) == 5e18, "burner tokens not refunded");
    }

    function test_GasBurningApproveCannotStarveBatch() public {
        GasBurnerToken burner = new GasBurnerToken(true, address(0));
        _sweepWithGasBurner(burner);
    }

    function test_Permit2BrokenBalanceOfTokenIsRefunded() public {
        BrokenBalanceOfToken broken = new BrokenBalanceOfToken();
        broken.mint(USER, 42e18);

        vm.startPrank(USER);
        broken.approve(address(permit2), type(uint256).max);
        dustA.approve(address(permit2), type(uint256).max);

        IPermit2.TokenPermissions[] memory p = new IPermit2.TokenPermissions[](2);
        p[0] = IPermit2.TokenPermissions(address(broken), 42e18);
        p[1] = IPermit2.TokenPermissions(address(dustA), 100e18);
        IPermit2.PermitBatchTransferFrom memory permit =
            IPermit2.PermitBatchTransferFrom(p, 7, block.timestamp + 60);

        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(broken), 42e18, 1e6, _swap(address(broken), address(usdc), 42e18, 1e6));
        o[1] = _order(address(dustA), 100e18, 10e6, _swap(address(dustA), address(usdc), 100e18, 10e6));

        (uint256 netOut,) = sweeper.sweepWithPermit2(permit, hex"", o, address(usdc), 0, false);
        vm.stopPrank();

        require(netOut == 9_850_000, "honest order missing");
        require(broken.internalBal(USER) == 42e18, "broken token stranded");
        require(broken.internalBal(address(sweeper)) == 0, "sweeper still holds broken token");
    }

    function test_ZeroDeltaPullDoesNotDrainPreExistingBalance() public {
        ZeroDeltaPullToken zeroDelta = new ZeroDeltaPullToken();
        // Simulate pre-existing stranded balance in the sweeper contract.
        zeroDelta.mint(address(sweeper), 50e18);

        vm.startPrank(USER);
        dustA.approve(address(sweeper), 100e18);
        DustSweeper.SwapOrder[] memory o = new DustSweeper.SwapOrder[](2);
        o[0] = _order(address(zeroDelta), 50e18, 0, hex"01");
        o[1] = _order(address(dustA), 100e18, 10e6, _swap(address(dustA), address(usdc), 100e18, 10e6));
        sweeper.sweepBatch(o, address(usdc), 0, false);
        vm.stopPrank();

        require(zeroDelta.balanceOf(USER) == 0, "pre-existing balance drained");
        require(zeroDelta.balanceOf(address(sweeper)) == 50e18, "pre-existing balance altered");
    }

    function test_SwapStepIsOnlyCallableBySelf() public {
        vm.expectRevert(bytes("OnlySelf"));
        sweeper.swapStep(address(dustA), 1, address(usdc), 0, hex"01");
    }

    function test_ConstructorRejectsAddressesWithoutCode() public {
        vm.expectRevert(bytes("NoCode"));
        new DustSweeper(address(0x1234), address(weth), address(permit2), TREASURY, 150);
    }
}
