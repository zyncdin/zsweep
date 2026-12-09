// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "./interfaces/IERC20.sol";
import {IWETH} from "./interfaces/IWETH.sol";
import {IPermit2} from "./interfaces/IPermit2.sol";

/// @title DustSweeper
/// @notice Immutable, zero-custody multi-token dust sweeper for Base.
///         - Only calls a single immutable whitelisted DEX aggregator router (no arbitrary calls).
///         - Each swap is isolated: it must deliver at least `minAmountOut` of `tokenOut` or it is
///           fully rolled back and the input is refunded to msg.sender.
///         - Hostile tokens (reverting, malformed return data, lying balances) are skipped, never bricking a batch.
///         - Splits a transparent, immutable protocol fee (capped <= 5%) paid in `tokenOut` and holds $0 at rest.
contract DustSweeper {
    uint16 public constant MAX_FEE_BPS = 500; // Hard ceiling: 5.00%
    uint16 public constant BPS_DENOMINATOR = 10_000;
    /// @dev Gas forwarded to any direct ERC-20 call (balanceOf/approve/transfer/transferFrom).
    ///      Bounds gas-burning tokens; generous enough for tokens with transfer hooks.
    uint256 public constant TOKEN_CALL_GAS = 300_000;
    /// @dev Gas forwarded to each isolated swap step (approve + router call + checks), so one
    ///      gas-burning token or route cannot starve the rest of the batch.
    uint256 public constant SWAP_STEP_GAS = 2_000_000;

    address public immutable ROUTER;
    address public immutable WETH;
    address public immutable PERMIT2;
    address public immutable FEE_RECIPIENT;
    uint16 public immutable FEE_BPS;

    uint256 private _locked = 1;

    struct SwapOrder {
        address tokenIn;
        uint256 amountIn;
        /// @dev Minimum `tokenOut` this single swap must deliver to the contract, else it is rolled back.
        uint256 minAmountOut;
        bytes swapData;
    }

    event Swept(
        address indexed user,
        address indexed tokenOut,
        uint256 succeededCount,
        uint256 skippedCount,
        uint256 netOut,
        uint256 feeAmount,
        bool unwrappedToNative
    );

    /// @dev `refundedAmount` is the amount actually returned to the user (0 if the refund transfer failed).
    event TokenSkipped(address indexed user, address indexed tokenIn, uint256 refundedAmount);
    event RefundFailed(address indexed user, address indexed tokenIn, uint256 amount);
    event AllowanceResetFailed(address indexed tokenIn);
    event FeeWaived(address indexed tokenOut, uint256 feeAmount);

    modifier nonReentrant() {
        require(_locked == 1, "Reentrancy");
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(
        address router,
        address weth,
        address permit2,
        address feeRecipient,
        uint16 feeBps
    ) {
        require(
            router != address(0) &&
                weth != address(0) &&
                permit2 != address(0) &&
                feeRecipient != address(0),
            "ZeroAddress"
        );
        require(
            router.code.length > 0 && weth.code.length > 0 && permit2.code.length > 0,
            "NoCode"
        );
        require(feeBps <= MAX_FEE_BPS, "FeeTooHigh");

        ROUTER = router;
        WETH = weth;
        PERMIT2 = permit2;
        FEE_RECIPIENT = feeRecipient;
        FEE_BPS = feeBps;
    }

    receive() external payable {
        require(msg.sender == WETH, "OnlyWETH");
    }

    /// @notice Sweeps multiple ERC-20 tokens via standard allowance (ideal for EIP-5792 1-click batching).
    function sweepBatch(
        SwapOrder[] calldata orders,
        address tokenOut,
        uint256 minTotalOut,
        bool unwrapToNative
    ) external nonReentrant returns (uint256 netOut, uint256 feeAmount) {
        _validateBatch(orders.length, tokenOut, unwrapToNative);

        uint256 outBefore = IERC20(tokenOut).balanceOf(address(this));
        uint256 succeededCount;
        uint256 skippedCount;

        for (uint256 i = 0; i < orders.length; ) {
            if (_pullAndSwap(orders[i], tokenOut)) {
                unchecked {
                    ++succeededCount;
                }
            } else {
                unchecked {
                    ++skippedCount;
                }
            }
            unchecked {
                ++i;
            }
        }

        (netOut, feeAmount) = _settlePayout(
            tokenOut,
            outBefore,
            minTotalOut,
            unwrapToNative,
            succeededCount,
            skippedCount
        );
    }

    /// @notice Sweeps multiple ERC-20 tokens in one call using a Uniswap Permit2 batch signature.
    /// @dev Permit2 batch transfers are all-or-nothing: a token whose transfer reverts reverts the whole call.
    ///      Tokens must be unique and differ from `tokenOut`.
    function sweepWithPermit2(
        IPermit2.PermitBatchTransferFrom calldata permit,
        bytes calldata signature,
        SwapOrder[] calldata orders,
        address tokenOut,
        uint256 minTotalOut,
        bool unwrapToNative
    ) external nonReentrant returns (uint256 netOut, uint256 feeAmount) {
        _validateBatch(orders.length, tokenOut, unwrapToNative);

        uint256 outBefore = IERC20(tokenOut).balanceOf(address(this));
        (uint256[] memory preBalances, uint256[] memory received) =
            _pullViaPermit2(permit, signature, orders, tokenOut);

        (uint256 succeededCount, uint256 skippedCount) =
            _swapAllPrePulled(orders, preBalances, received, tokenOut);

        (netOut, feeAmount) = _settlePayout(
            tokenOut,
            outBefore,
            minTotalOut,
            unwrapToNative,
            succeededCount,
            skippedCount
        );
    }

    /// @notice Internal swap step, only callable by this contract. Reverts (rolling back the swap and the
    ///         router allowance) unless the router call succeeds and delivers at least `minOut` of `tokenOut`.
    function swapStep(
        address tokenIn,
        uint256 amount,
        address tokenOut,
        uint256 minOut,
        bytes calldata swapData
    ) external returns (uint256 gained) {
        require(msg.sender == address(this), "OnlySelf");
        require(_forceApprove(tokenIn, ROUTER, amount), "ApproveFailed");

        uint256 outBeforeSwap = IERC20(tokenOut).balanceOf(address(this));
        require(_callRouter(swapData), "RouterCallFailed");
        uint256 outAfterSwap = IERC20(tokenOut).balanceOf(address(this));

        gained = outAfterSwap > outBeforeSwap ? outAfterSwap - outBeforeSwap : 0;
        require(gained > 0 && gained >= minOut, "InsufficientOutput");

        // Revoke any unused router allowance.
        if (!_tryApprove(tokenIn, ROUTER, 0)) {
            emit AllowanceResetFailed(tokenIn);
        }
    }

    function _pullViaPermit2(
        IPermit2.PermitBatchTransferFrom calldata permit,
        bytes calldata signature,
        SwapOrder[] calldata orders,
        address tokenOut
    ) internal returns (uint256[] memory preBalances, uint256[] memory received) {
        uint256 len = orders.length;
        require(permit.permitted.length == len, "LengthMismatch");

        preBalances = new uint256[](len);
        received = new uint256[](len);
        IPermit2.SignatureTransferDetails[] memory details =
            new IPermit2.SignatureTransferDetails[](len);

        for (uint256 i = 0; i < len; ) {
            address tokenIn = orders[i].tokenIn;
            require(permit.permitted[i].token == tokenIn, "TokenMismatch");
            require(tokenIn != address(0), "ZeroTokenIn");
            require(tokenIn != tokenOut, "TokenInIsTokenOut");
            for (uint256 j = 0; j < i; ) {
                require(orders[j].tokenIn != tokenIn, "DuplicateToken");
                unchecked {
                    ++j;
                }
            }

            preBalances[i] = _safeBalanceOf(tokenIn);
            details[i] = IPermit2.SignatureTransferDetails({
                to: address(this),
                requestedAmount: orders[i].amountIn
            });
            unchecked {
                ++i;
            }
        }

        IPermit2(PERMIT2).permitBatchTransferFrom(permit, details, msg.sender, signature);

        // Snapshot each delta immediately after the pull, before any swap runs.
        for (uint256 i = 0; i < len; ) {
            uint256 postBal = _safeBalanceOf(orders[i].tokenIn);
            received[i] = postBal > preBalances[i] ? postBal - preBalances[i] : 0;
            unchecked {
                ++i;
            }
        }
    }

    function _swapAllPrePulled(
        SwapOrder[] calldata orders,
        uint256[] memory preBalances,
        uint256[] memory received,
        address tokenOut
    ) internal returns (uint256 succeededCount, uint256 skippedCount) {
        for (uint256 i = 0; i < orders.length; ) {
            if (_swapPrePulled(orders[i], preBalances[i], received[i], tokenOut)) {
                unchecked {
                    ++succeededCount;
                }
            } else {
                unchecked {
                    ++skippedCount;
                }
            }
            unchecked {
                ++i;
            }
        }
    }

    function _pullAndSwap(SwapOrder calldata order, address tokenOut) internal returns (bool) {
        if (
            order.amountIn == 0 ||
            order.tokenIn == address(0) ||
            order.tokenIn == tokenOut ||
            order.swapData.length == 0
        ) {
            emit TokenSkipped(msg.sender, order.tokenIn, 0);
            return false;
        }

        uint256 inBeforePull = _safeBalanceOf(order.tokenIn);
        bool pulled = _tryTransferFrom(order.tokenIn, msg.sender, address(this), order.amountIn);
        uint256 inAfterPull = _safeBalanceOf(order.tokenIn);
        uint256 received = inAfterPull > inBeforePull ? inAfterPull - inBeforePull : 0;

        if (!pulled) {
            // Pull reported failure; if the token moved funds anyway (malformed return data), give them back.
            _skipAndRefund(order.tokenIn, received);
            return false;
        }

        if (received == 0) {
            // Pull reported success but no balance increase is observable (lying or broken balanceOf):
            // best-effort nominal refund only when pre-pull balance was 0 so pre-existing stranded
            // balances cannot be drawn down by a 0-delta token.
            _skipAndRefund(order.tokenIn, inBeforePull == 0 ? order.amountIn : 0);
            return false;
        }

        return
            _executeSingleSwap(
                order.tokenIn,
                inBeforePull,
                received,
                tokenOut,
                order.minAmountOut,
                order.swapData
            );
    }

    function _swapPrePulled(
        SwapOrder calldata order,
        uint256 preBal,
        uint256 received,
        address tokenOut
    ) internal returns (bool) {
        if (received == 0) {
            // Permit2 pull succeeded; if balanceOf returned 0 before and after (broken/lying balanceOf),
            // attempt a best-effort nominal refund without drawing down any pre-existing balance.
            _skipAndRefund(order.tokenIn, preBal == 0 ? order.amountIn : 0);
            return false;
        }
        if (order.swapData.length == 0) {
            _skipAndRefund(order.tokenIn, received);
            return false;
        }

        return
            _executeSingleSwap(
                order.tokenIn,
                preBal,
                received,
                tokenOut,
                order.minAmountOut,
                order.swapData
            );
    }

    function _validateBatch(uint256 count, address tokenOut, bool unwrapToNative) internal view {
        require(count > 0, "EmptyOrders");
        require(tokenOut != address(0), "ZeroTokenOut");
        if (unwrapToNative) {
            require(tokenOut == WETH, "UnwrapRequiresWETH");
        }
    }

    function _executeSingleSwap(
        address tokenIn,
        uint256 baseInBal,
        uint256 received,
        address tokenOut,
        uint256 minOut,
        bytes calldata swapData
    ) internal returns (bool ok) {
        try this.swapStep{gas: SWAP_STEP_GAS}(tokenIn, received, tokenOut, minOut, swapData) returns (uint256) {
            ok = true;
        } catch {
            ok = false;
        }

        uint256 postInBal = _safeBalanceOf(tokenIn);
        uint256 leftover = postInBal > baseInBal ? postInBal - baseInBal : 0;

        if (!ok) {
            _skipAndRefund(tokenIn, leftover);
            return false;
        }

        // Refund any partial unspent dust of tokenIn to the user.
        if (leftover > 0) {
            _tryRefund(tokenIn, leftover);
        }
        return true;
    }

    function _settlePayout(
        address tokenOut,
        uint256 outBefore,
        uint256 minTotalOut,
        bool unwrapToNative,
        uint256 succeededCount,
        uint256 skippedCount
    ) internal returns (uint256 netOut, uint256 feeAmount) {
        require(succeededCount > 0, "AllSwapsFailed");

        uint256 outAfter = IERC20(tokenOut).balanceOf(address(this));
        require(outAfter > outBefore, "InsufficientOutput");
        uint256 totalOut = outAfter - outBefore;
        feeAmount = (totalOut * FEE_BPS) / BPS_DENOMINATOR;
        netOut = totalOut - feeAmount;
        require(netOut >= minTotalOut, "SlippageExceeded");

        // Fee is always paid in `tokenOut` (WETH for native payouts) and never blocks the user's payout:
        // if the recipient cannot receive it, the fee is waived and goes to the user.
        if (feeAmount > 0 && !_tryTransfer(tokenOut, FEE_RECIPIENT, feeAmount)) {
            emit FeeWaived(tokenOut, feeAmount);
            feeAmount = 0;
            netOut = totalOut;
        }

        if (netOut > 0) {
            if (unwrapToNative) {
                IWETH(WETH).withdraw(netOut);
                _safeTransferETH(msg.sender, netOut);
            } else {
                _safeTransfer(tokenOut, msg.sender, netOut);
            }
        }

        emit Swept(
            msg.sender,
            tokenOut,
            succeededCount,
            skippedCount,
            netOut,
            feeAmount,
            unwrapToNative
        );
    }

    function _skipAndRefund(address token, uint256 amount) internal {
        uint256 refunded = amount > 0 && _tryRefund(token, amount) ? amount : 0;
        emit TokenSkipped(msg.sender, token, refunded);
    }

    function _tryRefund(address token, uint256 amount) internal returns (bool ok) {
        ok = _tryTransfer(token, msg.sender, amount);
        if (!ok) {
            emit RefundFailed(msg.sender, token, amount);
        }
    }

    /// @dev Calls the router without copying its return data (no return-data bomb).
    function _callRouter(bytes calldata swapData) internal returns (bool ok) {
        address router = ROUTER;
        bytes memory data = swapData;
        assembly ("memory-safe") {
            ok := call(gas(), router, 0, add(data, 0x20), mload(data), 0, 0)
        }
    }

    /// @dev Never reverts: returns 0 for missing code, failed calls, or short return data.
    ///      Copies at most 32 bytes of return data.
    function _safeBalanceOf(address token) internal view returns (uint256 bal) {
        if (token.code.length == 0) return 0;
        bytes memory data = abi.encodeWithSelector(IERC20.balanceOf.selector, address(this));
        assembly ("memory-safe") {
            let ok := staticcall(TOKEN_CALL_GAS, token, add(data, 0x20), mload(data), 0, 0x20)
            if and(ok, gt(returndatasize(), 0x1f)) {
                bal := mload(0)
            }
        }
    }

    /// @dev Never reverts. Success requires code at `token`, a non-reverting call and either empty return
    ///      data (non-standard tokens like USDT) or a first return word exactly equal to 1.
    ///      Copies at most 32 bytes of return data and forwards at most `TOKEN_CALL_GAS`.
    function _callOptionalBool(address token, bytes memory data) internal returns (bool success) {
        if (token.code.length == 0) return false;
        assembly ("memory-safe") {
            let ok := call(TOKEN_CALL_GAS, token, 0, add(data, 0x20), mload(data), 0, 0x20)
            if ok {
                switch returndatasize()
                case 0 {
                    success := 1
                }
                default {
                    success := and(gt(returndatasize(), 0x1f), eq(mload(0), 1))
                }
            }
        }
    }

    function _forceApprove(address token, address spender, uint256 amount) internal returns (bool) {
        if (_tryApprove(token, spender, amount)) return true;
        if (!_tryApprove(token, spender, 0)) return false;
        return _tryApprove(token, spender, amount);
    }

    function _tryApprove(address token, address spender, uint256 amount) internal returns (bool) {
        return _callOptionalBool(token, abi.encodeWithSelector(IERC20.approve.selector, spender, amount));
    }

    function _tryTransfer(address token, address to, uint256 amount) internal returns (bool) {
        return _callOptionalBool(token, abi.encodeWithSelector(IERC20.transfer.selector, to, amount));
    }

    function _tryTransferFrom(
        address token,
        address from,
        address to,
        uint256 amount
    ) internal returns (bool) {
        return
            _callOptionalBool(
                token,
                abi.encodeWithSelector(IERC20.transferFrom.selector, from, to, amount)
            );
    }

    function _safeTransfer(address token, address to, uint256 amount) internal {
        require(_tryTransfer(token, to, amount), "TransferFailed");
    }

    function _safeTransferETH(address to, uint256 amount) internal {
        (bool ok, ) = to.call{value: amount}("");
        require(ok, "ETHTransferFailed");
    }
}
