// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {DustSweeper} from "../src/DustSweeper.sol";

interface VmScript {
    function envAddress(string calldata name) external view returns (address);
    function envOr(string calldata name, uint256 defaultValue) external view returns (uint256);
    function startBroadcast() external;
    function stopBroadcast() external;
}

/// @notice Base mainnet deployment script for DustSweeper.
/// Usage:
///   FEE_RECIPIENT=0xYourTreasury FEE_BPS=150 forge script script/DeployBase.s.sol \
///     --rpc-url https://mainnet.base.org --account myDeployer --broadcast --verify
contract DeployBase {
    VmScript private constant vm = VmScript(address(uint160(uint256(keccak256("hevm cheat code")))));

    // Verified Base mainnet addresses
    address internal constant KYBERSWAP_ROUTER_V2 = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5;
    address internal constant BASE_WETH = 0x4200000000000000000000000000000000000006;
    address internal constant UNISWAP_PERMIT2 = 0x000000000022D473030F116dDEE9F6B43aC78BA3;

    function run() external returns (DustSweeper deployed) {
        address feeRecipient = vm.envAddress("FEE_RECIPIENT");
        uint256 rawFeeBps = vm.envOr("FEE_BPS", uint256(150)); // default 1.50%
        require(rawFeeBps <= 500, "FeeTooHigh");
        uint16 feeBps = uint16(rawFeeBps);

        vm.startBroadcast();
        deployed = new DustSweeper(
            KYBERSWAP_ROUTER_V2,
            BASE_WETH,
            UNISWAP_PERMIT2,
            feeRecipient,
            feeBps
        );
        vm.stopBroadcast();
    }
}
