# zSweep — 1-Tap Base Dust Sweeper & Farcaster Mini App

Zero-custody, multi-token dust sweeper for **Base Mainnet (Chain ID 8453)**. Scans any Base wallet for stranded ERC-20 dust directly on-chain via Base Multicall3 (Superchain + CoinGecko Base token lists + DeFiLlama USD pricing), builds verified KyberSwap aggregator routes, and consolidates up to 15 tokens into native **ETH** or **USDC** in a single atomic EIP-5792 batch transaction.

---

## Architecture & Security Guarantees

`contracts/src/DustSweeper.sol` is engineered for zero trust surface:

- **Immutable & Ownerless**: `ROUTER`, `WETH`, `PERMIT2`, `FEE_RECIPIENT`, and `FEE_BPS` are set once in the constructor. No upgrade proxy, no pause key, no admin drain.
- **Whitelisted Router Only**: The contract can only call the single immutable KyberSwap Base `MetaAggregationRouterV2` (`0x6131B5fae19EA4f9D964eAc0408E4408b66337b5`). Arbitrary external calls are impossible.
- **Skip-On-Fail & Instant Refund**: Honeypots, paused tokens, malformed tokens, or broken quotes never brick a batch. Each swap runs in an isolated self-call that must deliver at least its `minAmountOut`; otherwise it is fully rolled back (router allowance included) and the input is refunded straight to `msg.sender`.
- **Zero Custody ($0 At Rest)**: The contract holds no user deposits or TVL between transactions (`nonReentrant`, full output settlement + optional WETH unwrap to native ETH).
- **Transparent Immutable Fee**: Default `1.50%` (`150` bps), hard-capped in bytecode at `5.00%` (`MAX_FEE_BPS = 500`), deducted only from realized output and paid in the output token (WETH for native-ETH payouts). If the fee recipient cannot receive it, the fee is waived rather than blocking the user.
- **Verified Calldata**: `/api/quote` decodes every KyberSwap route and rejects it unless it swaps exactly the requested token/amount, delivers to the sweeper, and carries no extra fee receivers. Each route is also cross-checked against independent DeFiLlama prices, and the protocol fee is read from the deployed contract.
- **Bounded Gas**: Direct token calls are capped at `300k` gas and each isolated swap step at `2M`, so a gas-burning token or route is skipped instead of starving the batch.
- **$0/Month Data & Hosting Stack**:
  - **Balances & Pricing**: On-chain Base Multicall3 (`mainnet.base.org`) over Superchain + CoinGecko Base token lists + DeFiLlama live USD prices (no API keys)
  - **Quotes & Calldata**: KyberSwap Base Aggregator v1 public API (no API key)
  - **Hosting**: Vercel Hobby tier ($0/month) at `zsweep.zyncdin.com`
  - **Distribution**: Farcaster Mini App published by @zyncdin (`/.well-known/farcaster.json` + `fc:miniapp` embed)

---

## Stack (Latest Verified Versions)

- **Smart Contracts**: Solidity `0.8.24`, Foundry (`cancun` EVM, 10,000 optimizer runs)
- **Web & API**: Next.js `16.5.1`, React `19.3.1`, Tailwind CSS `4.3.5`
- **Web3 & Mini App**: Wagmi `3.7.12`, Viem `2.58.10`, `@wagmi/connectors`, TanStack Query `5.108.6`, `@farcaster/miniapp-sdk` `0.4.0`, `@farcaster/miniapp-wagmi-connector` `3.0.0`

---

## 1. Run Smart Contract Tests

```bash
cd contracts
forge test -vv
```

Runs 26 unit tests: exact fee splits, native ETH unwrapping (fee paid in WETH), honeypot skip-and-refund, per-order `minAmountOut` rollback, slippage protection, all-fail revert, Permit2 batch transfers (duplicate / `tokenOut`-as-input rejection), constructor bounds, zero residual contract balance, and adversarial tokens/routers (malformed return data, lying balances, return-data bombs, gas-burning tokens and routes, output skimming, fee-bypass routes, blocked fee recipients, failed refunds).

### Base Mainnet Fork Test (live KyberSwap calldata)

```bash
cd contracts
# PowerShell: $env:FOUNDRY_PROFILE="fork"; $env:BASE_FORK_RPC_URL="https://mainnet.base.org"
FOUNDRY_PROFILE=fork BASE_FORK_RPC_URL=https://mainnet.base.org forge test --match-contract BaseFork -vv
```

Deploys `DustSweeper` on a Base fork and sweeps WETH → USDC → native ETH through the real KyberSwap `MetaAggregationRouterV2`, using calldata fetched live by `script/kyber-route.ts` (`vm.ffi`, enabled only in the `fork` profile; requires `bun`). Skipped automatically when `BASE_FORK_RPC_URL` is unset.

---

## 2. Deploy `DustSweeper.sol` to Base Mainnet (~$0.10 ETH gas)

Set your payout address and deployer key in your terminal (never commit real keys):

```bash
cd contracts

# PowerShell example:
$env:FEE_RECIPIENT = "0xYourPayoutWalletAddress"
$env:FEE_BPS = "150" # 1.50% (max 500 = 5.00%)
$env:PRIVATE_KEY = "0xYourDeployerPrivateKey"
$env:BASESCAN_API_KEY = "YourBaseScanApiKey"

forge script script/DeployBase.s.sol:DeployBase `
  --rpc-url https://mainnet.base.org `
  --private-key $env:PRIVATE_KEY `
  --broadcast `
  --verify `
  --etherscan-api-key $env:BASESCAN_API_KEY
```

Copy the deployed contract address into `NEXT_PUBLIC_SWEEPER_ADDRESS`.

---

## 3. Run the Web App Locally

```bash
cd web
cp .env.example .env.local
bun install
bun dev
```

Open `http://localhost:3000`. Even before deploying `DustSweeper.sol`, click **Inspect Sample Base Wallet** or paste any Base `0x...` address to test live on-chain dust scanning and live KyberSwap routing.

### Typecheck & Production Build

```bash
cd web
bun run typecheck
bun run build
```

---

## 4. Deploy to Vercel & Publish as a Farcaster Mini App (`zsweep.zyncdin.com`, by @zyncdin)

Published by **@zyncdin** (FID `3336586`) at **`https://zsweep.zyncdin.com`**. The Farcaster domain association is bound to that exact host, so a new association is required for it; `zyncd.in`'s does not carry over.

1. **Vercel project**: import the repo with Root Directory `web` (commit `web/`, including `web/.zyncdin/packs/*.tgz`, first). Add the custom domain `zsweep.zyncdin.com` and create the DNS record Vercel shows (`CNAME zsweep → cname.vercel-dns.com`) at the `zyncdin.com` DNS provider.
2. **Environment variables** (Vercel → Project Settings → Environment Variables, Production):
   - `NEXT_PUBLIC_SWEEPER_ADDRESS` — deployed Base `DustSweeper.sol` address (step 2)
   - `NEXT_PUBLIC_APP_URL` — `https://zsweep.zyncdin.com`
   - `NEXT_PUBLIC_BASE_RPC_URL` — `https://mainnet.base.org` or a dedicated Base RPC (it is also used in the browser, so restrict any keyed URL to the domain)
   - `BASE_BUILDER_ADDRESSES` — Base Build owner address(es), comma-separated (emits `baseBuilder.allowedAddresses` for Base App verification)
3. **Sign the domain as @zyncdin**: in the Farcaster app logged in as @zyncdin → Settings → Developer → Domains (Manifest tool) → enter `zsweep.zyncdin.com` → copy the three values into:
   - `NEXT_PUBLIC_FARCASTER_HEADER`
   - `NEXT_PUBLIC_FARCASTER_PAYLOAD` (must decode to `{"domain":"zsweep.zyncdin.com"}`)
   - `NEXT_PUBLIC_FARCASTER_SIGNATURE`
4. **Redeploy and verify** `https://zsweep.zyncdin.com/.well-known/farcaster.json` returns `accountAssociation`, `miniapp` and `baseBuilder`; then check the embed in the Farcaster developer preview tool and cast the URL to render the `fc:miniapp` launch embed.

**App assets**: the icon is the static, alpha-free `web/public/icon-1024.png` (1024×1024, required by Farcaster); the splash is `/api/splash` (200×200 on `#120f1d`). After changing the artwork in `src/lib/brand-art.tsx`, run the app and regenerate the icon with `pwsh scripts/generate-icon.ps1`.
