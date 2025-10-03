# 🐛 Lit PKP + Lens Protocol ERC-1271 Issue

## ⚠️ IMPORTANT: Lit Protocol V8

This demo uses **Lit Protocol V8** (latest version):
- **SDK Version**: `@lit-protocol/lit-client@8.0.0-alpha.18`
- **Network**: `naga-dev` (Lit V8 development network)
- **Auth**: `@lit-protocol/auth@8.0.0`

📚 **Official V8 Documentation**: https://litprotocol.mintlify.app/

## Getting a PKP for Testing

**You need to mint a PKP first!** Use the official Lit V8 interactive docs:

🔗 **Mint PKP Here**: https://naga-v8-interactive-docs.vercel.app/eoa-auth

### Steps to Mint PKP:
1. Go to the link above
2. Connect your wallet
3. Follow "Step 3: Get or Mint PKP"
4. Click "Mint a fresh PKP"
5. Copy the PKP Public Key (starts with `0x04...`)
6. Use it in this demo

## Problem

PKPs cannot be used as account managers in Lens Protocol v3 because:
1. Lens Protocol requires managers to implement **ERC-1271** (`isValidSignature()`)
2. PKPs have **no on-chain bytecode** (returns `0x`)
3. Lens rejects PKP addresses with error: **"not a valid ERC1271 address"**

## Reproduction

### Setup
```bash
npm install
npm run dev
```

### Steps
1. **Get a PKP**: Mint one from https://naga-v8-interactive-docs.vercel.app/eoa-auth
2. **Connect Wallet** (MetaMask)
3. **Left Side (Works)**: Enter Lens account address → Login with wallet ✅
4. **Right Side (Fails)**: Enter PKP public key + Lens account → Login with PKP ❌

### Expected Behavior
PKP should be able to sign and authenticate as a Lens manager

### Actual Behavior
```
Error: Invalid signature: The provided address is not a valid ERC1271 address: 0x400Eb86D...
```

## Technical Details

**PKP Address Check:**
```javascript
const bytecode = await client.getCode({ address: pkpAddress })
console.log(bytecode) // "0x" (no bytecode)
```

**Why it fails:**
- Lens calls: `pkpAddress.isValidSignature(hash, signature)`
- PKP has no code, so function doesn't exist
- Lens rejects it before even checking the signature

## Evidence

### Console Logs
```
PKP address bytecode: 0x (empty - not a contract)
Type: local (EOA-like account)
❌ Invalid signature: The provided address is not a valid ERC1271 address
```

### What Works
- ✅ PKP can sign messages (EIP-191, EIP-712)
- ✅ Signatures are cryptographically valid
- ✅ Direct wallet authentication works

### What Doesn't Work
- ❌ Using PKP address as Lens manager
- ❌ PKP cannot implement `isValidSignature()` (no bytecode)

## Current Workaround

Deploy a smart contract wrapper:
```solidity
contract PKPWallet {
    address public pkpOwner;

    function isValidSignature(bytes32 hash, bytes memory signature)
        external view returns (bytes4) {
        // Verify signature from PKP
        return 0x1626ba7e; // ERC-1271 magic value
    }
}
```

## Question for Lit Team

Is there a recommended way to use PKPs with protocols that require ERC-1271?

Options:
1. ✅ Wrap PKPs in Account Abstraction wallets (Alchemy Account Kit, Pimlico)
2. ✅ Deploy custom ERC-1271 wrapper contracts
3. ❓ Something native from Lit Protocol?

## Environment

**Lit Protocol V8:**
- SDK: `@lit-protocol/lit-client@8.0.0-alpha.18`
- Auth: `@lit-protocol/auth@8.0.0`
- Networks: `@lit-protocol/networks@8.0.0-alpha.27`
- Network: `naga-dev` (Lit V8 development network)
- Docs: https://litprotocol.mintlify.app/

**Lens Protocol:**
- Client: `@lens-protocol/client@canary-20250430134539`
- Network: Lens Testnet (Chain ID: 37111)
- SDK: `@lens-chain/sdk@1.0.3`

**Example PKP:**
- Public Key: `0x04a968e62fcae66bede7fa4d3f03b53eb783d6e44d6f7be15652fe0cdec2c84ab7...`
- Derived Address: `0x400Eb86D988A1aBFC7Fc9275f9FD88f70Fa03595`

## References

- [Lit Protocol - Smart Contract Accounts](https://developer.litprotocol.com/integrations/aa/overview)
- [EIP-1271 Standard](https://eips.ethereum.org/EIPS/eip-1271)
- [Lens Protocol v3](https://github.com/lens-protocol/lens-v3)
