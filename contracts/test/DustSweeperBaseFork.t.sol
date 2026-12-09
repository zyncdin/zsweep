// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {DustSweeper} from "../src/DustSweeper.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {IWETH} from "../src/interfaces/IWETH.sol";

interface VmFork {
    function envOr(string calldata name, string calldata defaultValue) external view returns (string memory);
    function createSelectFork(string calldata urlOrAlias) external returns (uint256);
    function ffi(string[] calldata commandInput) external returns (bytes memory);
    function deal(address who, uint256 newBalance) external;
    function startPrank(address msgSender) external;
    function stopPrank() external;
    function skip(bool skipTest) external;
    function toString(address value) external pure returns (string memory);
    function toString(uint256 value) external pure returns (string memory);
}

/// @notice End-to-end test against Base mainnet state, the real KyberSwap MetaAggregationRouterV2 and live
///         `/route/build` calldata. Skipped unless BASE_FORK_RPC_URL is set. Run with:
///         FOUNDRY_PROFILE=fork BASE_FORK_RPC_URL=https://mainnet.base.org forge test --match-contract BaseFork -vv
contract DustSweeperBaseForkTest {
    VmFork private constant vm = VmFork(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant KYBERSWAP_ROUTER_V2 = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5;
    address private constant WETH = 0x4200000000000000000000000000000000000006;
    address private constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address private constant PERMIT2 = 0x000000000022D473030F116dDEE9F6B43aC78BA3;
    address private constant TREASURY = address(0x7EA5);
    address private constant USER = address(0xA11CE5);
    uint16 private constant FEE_BPS = 150;

    bool private forkEnabled;
    DustSweeper private sweeper;

    function setUp() public {
        string memory rpc = vm.envOr("BASE_FORK_RPC_URL", string(""));
        if (bytes(rpc).length == 0) return;
        forkEnabled = true;
        vm.createSelectFork(rpc);
        sweeper = new DustSweeper(KYBERSWAP_ROUTER_V2, WETH, PERMIT2, TREASURY, FEE_BPS);
    }

    function _liveRoute(address tokenIn, address tokenOut, uint256 amountIn)
        internal
        returns (uint256 amountOut, bytes memory swapData)
    {
        string[] memory cmd = new string[](6);
        cmd[0] = "bun";
        cmd[1] = "script/kyber-route.ts";
        cmd[2] = vm.toString(tokenIn);
        cmd[3] = vm.toString(tokenOut);
        cmd[4] = vm.toString(amountIn);
        cmd[5] = vm.toString(address(sweeper));
        (amountOut, swapData) = abi.decode(vm.ffi(cmd), (uint256, bytes));
    }

    function _sweepOne(address tokenIn, uint256 amountIn, address tokenOut, bool unwrap)
        internal
        returns (uint256 netOut, uint256 feeAmount)
    {
        (uint256 quotedOut, bytes memory swapData) = _liveRoute(tokenIn, tokenOut, amountIn);
        require(quotedOut > 0, "empty quote");

        DustSweeper.SwapOrder[] memory orders = new DustSweeper.SwapOrder[](1);
        orders[0] = DustSweeper.SwapOrder({
            tokenIn: tokenIn,
            amountIn: amountIn,
            minAmountOut: (quotedOut * 98) / 100,
            swapData: swapData
        });
        uint256 minTotalOut = (((quotedOut * 98) / 100) * (10_000 - FEE_BPS)) / 10_000;

        vm.startPrank(USER);
        require(IERC20(tokenIn).approve(address(sweeper), amountIn), "approve");
        (netOut, feeAmount) = sweeper.sweepBatch(orders, tokenOut, minTotalOut, unwrap);
        vm.stopPrank();

        require(netOut >= minTotalOut, "below min");
        require(feeAmount == ((netOut + feeAmount) * FEE_BPS) / 10_000, "fee split");
        require(IERC20(tokenIn).balanceOf(address(sweeper)) == 0, "residual tokenIn");
        require(IERC20(tokenOut).balanceOf(address(sweeper)) == 0, "residual tokenOut");
        require(address(sweeper).balance == 0, "residual ETH");
        require(IERC20(tokenIn).allowance(address(sweeper), KYBERSWAP_ROUTER_V2) == 0, "router allowance");
    }

    function test_Fork_SweepsWethToUsdcThenUsdcToNativeEth() public {
        if (!forkEnabled) {
            vm.skip(true);
            return;
        }

        vm.deal(USER, 1 ether);
        vm.startPrank(USER);
        IWETH(WETH).deposit{value: 0.01 ether}();
        vm.stopPrank();

        // Leg 1: WETH -> USDC through the real KyberSwap router.
        (uint256 usdcNet, uint256 usdcFee) = _sweepOne(WETH, 0.01 ether, USDC, false);
        require(IERC20(USDC).balanceOf(USER) == usdcNet && usdcNet > 0, "user USDC");
        require(IERC20(USDC).balanceOf(TREASURY) == usdcFee && usdcFee > 0, "treasury USDC");

        // Leg 2: USDC -> WETH, unwrapped to native ETH for the user; fee paid in WETH.
        uint256 ethBefore = USER.balance;
        (uint256 ethNet, uint256 wethFee) = _sweepOne(USDC, usdcNet, WETH, true);
        require(USER.balance - ethBefore == ethNet && ethNet > 0, "user ETH");
        require(IERC20(WETH).balanceOf(TREASURY) == wethFee && wethFee > 0, "treasury WETH");
    }
}
