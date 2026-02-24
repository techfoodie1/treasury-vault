# 🏦 Treasury Vault

> A conservative yield generation system for DAO treasuries on Stacks blockchain

[![Clarity](https://img.shields.io/badge/Clarity-Smart%20Contract-5546FF)](https://clarity-lang.org/)
[![Stacks](https://img.shields.io/badge/Stacks-Blockchain-5546FF)](https://www.stacks.co/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Treasury Vault enables DAOs to generate sustainable yield through options-based strategies (covered calls and cash-secured puts) while maintaining full democratic governance control over treasury funds.

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [How It Works](#-how-it-works)
- [Quick Start](#-quick-start)
- [Contract Functions](#-contract-functions)
- [Yield Strategies](#-yield-strategies)
- [Governance](#-governance)
- [Security](#-security)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Examples](#-examples)
- [FAQ](#-faq)

---

## 🎯 Overview

Treasury Vault solves the problem of idle DAO treasury funds by implementing conservative, institutional-grade options strategies to generate yield without taking excessive risk.

### Why Treasury Vault?

- **📈 Generate Yield**: Earn 10-40% APY through premium collection
- **🛡️ Conservative**: Options-based strategies with defined risk
- **🗳️ Democratic**: Full DAO governance over all treasury decisions
- **🔒 Secure**: Automated collateral management and safety checks
- **⚡ Efficient**: Built on Stacks for Bitcoin-level security

### Who Is This For?

- **DAOs** with idle treasury funds seeking yield
- **Protocol Treasuries** looking for conservative income strategies
- **Community Funds** that need transparent governance
- **Investment DAOs** managing member capital

---

## ✨ Key Features

### 1. 💰 Treasury Management
```clarity
✓ Secure STX deposits and tracking
✓ Real-time balance monitoring
✓ Multi-signature control via governance
✓ Transparent fund allocation
```

### 2. 📊 Options Trading
```clarity
✓ Covered Calls - Earn premiums on held assets
✓ Cash-Secured Puts - Get paid to buy at discount
✓ Automatic collateral locking
✓ Expiry-based settlement
```

### 3. 🗳️ DAO Governance
```clarity
✓ Share-based voting system
✓ Proposal creation by members
✓ Democratic proposal execution
✓ Full vote transparency
```

---

## 🔄 How It Works

### Conservative Yield Strategy

```
┌─────────────────────────────────────────────────────────┐
│                    TREASURY VAULT                        │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  💵 Treasury Funds (STX)                                │
│       │                                                  │
│       ├─── Write Covered Calls ────────► 📈 Premium    │
│       │    (Sell upside potential)         Income       │
│       │                                                  │
│       └─── Write Cash-Secured Puts ────► 💵 Premium    │
│            (Get paid to buy at discount)   Income       │
│                                                          │
│  Result: 10-40% APY from premiums                       │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### Covered Call Example
```
Current Price: 2.00 STX
Strike Price: 2.50 STX (25% OTM)
Premium: 0.05 STX (5% yield)

Scenarios:
• Price stays below 2.50 → Keep premium + assets ✓
• Price rises above 2.50 → Sell at 2.50 (25% gain) + premium ✓
```

### Cash-Secured Put Example
```
Current Price: 2.00 STX
Strike Price: 1.50 STX (25% OTM)
Premium: 0.04 STX (4% yield)

Scenarios:
• Price stays above 1.50 → Keep premium ✓
• Price falls below 1.50 → Buy at 1.50 (25% discount) ✓
```

---

## 🚀 Quick Start

### Installation

```bash
# 1. Install Clarinet
brew install clarinet  # macOS
# or download from: https://github.com/hirosystems/clarinet/releases

# 2. Create project
clarinet new my-treasury-vault
cd my-treasury-vault

# 3. Add contract
cp treasury-vault.clar contracts/

# 4. Verify contract
clarinet check
```

### Basic Usage

```clarity
;; 1. Deploy contract
;; Contract owner is automatically set to deployer

;; 2. Add DAO members with voting shares
(contract-call? .treasury-vault add-shares 'SP2ABC... u500)
(contract-call? .treasury-vault add-shares 'SP2DEF... u300)
(contract-call? .treasury-vault add-shares 'SP2GHI... u200)

;; 3. Deposit initial funds
(contract-call? .treasury-vault deposit u50000000)  ;; 50 STX

;; 4. Write your first covered call
(contract-call? .treasury-vault write-covered-call
    u2400000     ;; Strike: 2.40 STX
    u60000       ;; Premium: 0.06 STX
    u1000000     ;; Collateral: 1 STX
    u4320        ;; Expiry: ~30 days
    'SP2BUYER...)  ;; Buyer address
```

---

## 📚 Contract Functions

### Treasury Functions

#### 💵 `deposit`
Deposit STX into the treasury vault.

```clarity
(contract-call? .treasury-vault deposit u10000000)
```
- **Parameters**: `amount` (uint) - Amount in microSTX
- **Returns**: `(ok true)` on success
- **Access**: Public
- **Example**: `u10000000` = 10 STX

#### 📊 `get-treasury-balance`
View current treasury balance.

```clarity
(contract-call? .treasury-vault get-treasury-balance)
```
- **Returns**: Current balance in microSTX
- **Access**: Read-only

---

### Options Functions

#### 📈 `write-covered-call`
Create a covered call option - earn premium by selling upside potential.

```clarity
(contract-call? .treasury-vault write-covered-call
    u2500000     ;; strike-price
    u50000       ;; premium
    u1000000     ;; collateral
    u4320        ;; expiry-height
    'SP2BUYER...)  ;; buyer
```

**Parameters**:
- `strike-price` (uint) - Exercise price in microSTX
- `premium` (uint) - Premium received upfront
- `collateral` (uint) - Amount of asset to lock
- `expiry-height` (uint) - Block height when option expires
- `buyer` (principal) - Who can exercise the option

**Returns**: Option ID (uint)  
**Access**: Contract owner only

#### 📉 `write-cash-secured-put`
Create a cash-secured put option - earn premium and potentially buy at discount.

```clarity
(contract-call? .treasury-vault write-cash-secured-put
    u1500000     ;; strike-price
    u40000       ;; premium
    u1500000     ;; collateral
    u4320        ;; expiry-height
    'SP2BUYER...)  ;; buyer
```

**Parameters**: Same as covered call  
**Returns**: Option ID (uint)  
**Access**: Contract owner only

#### ⚡ `exercise-option`
Exercise an active, non-expired option (called by buyer).

```clarity
(contract-call? .treasury-vault exercise-option u0)
```

**Parameters**: `option-id` (uint)  
**Access**: Option buyer only

#### ✅ `settle-expired-option`
Settle expired option and return collateral to treasury.

```clarity
(contract-call? .treasury-vault settle-expired-option u0)
```

**Parameters**: `option-id` (uint)  
**Access**: Public (anyone can trigger after expiry)

#### 🔍 `get-option`
Retrieve option details.

```clarity
(contract-call? .treasury-vault get-option u0)
```

**Returns**: Option data tuple or none

---

### Governance Functions

#### 👥 `add-shares`
Grant voting shares to a DAO member.

```clarity
(contract-call? .treasury-vault add-shares 'SP2MEMBER... u500)
```

**Parameters**:
- `member` (principal) - Member address
- `shares` (uint) - Number of voting shares

**Access**: Contract owner only

#### 📝 `create-proposal`
Create a governance proposal for fund allocation.

```clarity
(contract-call? .treasury-vault create-proposal
    "Fund development team"  ;; description
    u500000                  ;; amount
    'SP2RECIPIENT...         ;; recipient
    u144)                    ;; voting-period (blocks)
```

**Parameters**:
- `description` (string-ascii 256) - Proposal description
- `amount` (uint) - Amount to transfer
- `recipient` (principal) - Recipient address
- `voting-period` (uint) - Voting duration in blocks

**Returns**: Proposal ID  
**Access**: Members with shares only

#### 🗳️ `vote-on-proposal`
Vote on an active proposal.

```clarity
(contract-call? .treasury-vault vote-on-proposal u0 true)
```

**Parameters**:
- `proposal-id` (uint) - Proposal identifier
- `vote-yes` (bool) - true for yes, false for no

**Access**: Members with shares (one vote per member)

#### ✅ `execute-proposal`
Execute a proposal that passed voting.

```clarity
(contract-call? .treasury-vault execute-proposal u0)
```

**Parameters**: `proposal-id` (uint)  
**Requirements**: Voting ended + >50% yes votes  
**Access**: Public

#### 🔄 `transfer-ownership`
Transfer contract ownership.

```clarity
(contract-call? .treasury-vault transfer-ownership 'SP2NEW-OWNER...)
```

**Access**: Current owner only

---

## 💡 Yield Strategies

### Strategy 1: Monthly Income (Moderate Risk)
**Target**: 3-4% monthly yield (36-48% APY)

```clarity
;; Write 4 covered calls at different strikes
(write-covered-call u2400000 u50000 u1000000 u720 buyer)  ;; 20% OTM
(write-covered-call u2500000 u45000 u1000000 u720 buyer)  ;; 25% OTM
(write-covered-call u2600000 u40000 u1000000 u720 buyer)  ;; 30% OTM
(write-covered-call u2700000 u35000 u1000000 u720 buyer)  ;; 35% OTM

;; Write 2 cash-secured puts
(write-cash-secured-put u1800000 u35000 u1800000 u720 buyer)  ;; 10% OTM
(write-cash-secured-put u1700000 u40000 u1700000 u720 buyer)  ;; 15% OTM

;; Total premium: ~0.245 STX on 7.5 STX deployed = 3.3% monthly
```

### Strategy 2: Ultra-Conservative (Low Risk)
**Target**: 1-2% monthly yield (12-24% APY)

```clarity
;; Wide strikes (30-40% OTM) with longer expiries
(write-covered-call u2800000 u30000 u1000000 u1440 buyer)  ;; 40% OTM, 60 days
(write-cash-secured-put u1400000 u25000 u1400000 u1440 buyer)  ;; 30% OTM, 60 days

;; Lower yield but much safer - unlikely to be exercised
```

### Strategy 3: Aggressive Income (Higher Risk)
**Target**: 5-8% monthly yield (60-96% APY)

```clarity
;; Tight strikes (5-10% OTM) with weekly expiries
(write-covered-call u2100000 u60000 u1000000 u180 buyer)  ;; 5% OTM, 1 week
(write-covered-call u2150000 u55000 u1000000 u180 buyer)  ;; 7.5% OTM, 1 week

;; Higher premiums but more likely to be exercised
```

---

## 🗳️ Governance

### How Governance Works

```
1. Members hold shares proportional to their voting power
2. Any member can create a proposal
3. Members vote with their shares
4. Proposals pass with >50% yes votes
5. Anyone can execute passed proposals
```

### Governance Example

```clarity
;; Step 1: Add members
(add-shares 'SP2ALICE... u400)  ;; 40% voting power
(add-shares 'SP2BOB... u300)    ;; 30% voting power
(add-shares 'SP2CAROL... u300)  ;; 30% voting power

;; Step 2: Create proposal
(create-proposal 
    "Fund Q1 development: 5 STX"
    u5000000
    'SP2DEV-TEAM...
    u144)  ;; Returns: (ok u0)

;; Step 3: Members vote
;; Alice votes yes (400 shares)
(vote-on-proposal u0 true)  ;; Yes: 400

;; Bob votes yes (300 shares)
(vote-on-proposal u0 true)  ;; Yes: 700

;; Carol votes no (300 shares)
(vote-on-proposal u0 false)  ;; No: 300

;; Step 4: Execute after voting period
;; Result: 700 yes vs 300 no (70% yes) - PASSES
(execute-proposal u0)  ;; Transfers 5 STX to dev team
```

---

## 🔒 Security

### Built-in Safety Features

✅ **Authorization Control**: Critical functions restricted to owner  
✅ **Collateral Locking**: Automatic management prevents over-commitment  
✅ **Expiry Validation**: Options can only be exercised before expiration  
✅ **Governance Checks**: Proposals require majority to execute  
✅ **Balance Verification**: Prevents operations exceeding treasury balance  
✅ **Exercise Protection**: Options can only be exercised once  
✅ **Vote Protection**: Members cannot vote twice on same proposal

### Error Codes

| Code | Error | Description |
|------|-------|-------------|
| `u100` | `ERR-NOT-AUTHORIZED` | Caller not authorized for this action |
| `u101` | `ERR-INVALID-AMOUNT` | Invalid or zero amount provided |
| `u102` | `ERR-INSUFFICIENT-BALANCE` | Treasury balance too low |
| `u103` | `ERR-OPTION-NOT-FOUND` | Option ID doesn't exist |
| `u104` | `ERR-OPTION-EXPIRED` | Option past expiry date |
| `u105` | `ERR-OPTION-NOT-EXPIRED` | Option not yet expired |
| `u106` | `ERR-ALREADY-EXERCISED` | Option or vote already used |
| `u107` | `ERR-INVALID-STRIKE` | Invalid strike price |
| `u108` | `ERR-INVALID-EXPIRY` | Invalid expiry height |

### Best Practices

1. **Start Small**: Begin with 10-20% of treasury in options
2. **Diversify Strikes**: Use multiple strike prices
3. **Stagger Expiries**: Don't put all options at same expiry
4. **Monitor Regularly**: Check and settle expired options
5. **Test Governance**: Run test votes before production
6. **Secure Keys**: Use hardware wallet for contract owner
7. **Document Strategy**: Share strategy with DAO members

---

## 🧪 Testing

### Console Testing (Any Clarinet Version)

```bash
# Start console
clarinet console

# Run tests from console-tests.clar
# Copy/paste test blocks and verify outputs
```

See `console-tests.clar` for ready-to-run test suite.

### Automated Testing (Clarinet 2.0+)

```bash
# Run full test suite
clarinet test

# Run with coverage
clarinet test --coverage

# Run specific test
clarinet test --filter "deposit"
```

See `treasury-vault_test.ts` for TypeScript test suite.

### Manual Verification Checklist

- [ ] Contract deploys successfully
- [ ] Can deposit STX
- [ ] Can add governance shares
- [ ] Can create and vote on proposals
- [ ] Can write covered calls
- [ ] Can write cash-secured puts
- [ ] Options track correctly
- [ ] Balances update properly
- [ ] Authorization works
- [ ] Errors return correct codes

---

## 🚀 Deployment

### Testnet Deployment

```bash
# 1. Check contract
clarinet check

# 2. Deploy to testnet
clarinet deploy --testnet

# 3. Note your contract address
# Format: ST123ABC...XYZ.treasury-vault
```

### Mainnet Deployment

```bash
# Ensure you have ~0.5 STX for deployment fees
clarinet deploy --mainnet

# Verify deployment
stx get-contract-info <your-address>.treasury-vault
```

### Post-Deployment Setup

```clarity
;; 1. Add initial members
(contract-call? 'SP...XYZ.treasury-vault add-shares 'SP2MEMBER1... u400)
(contract-call? 'SP...XYZ.treasury-vault add-shares 'SP2MEMBER2... u300)
(contract-call? 'SP...XYZ.treasury-vault add-shares 'SP2MEMBER3... u300)

;; 2. Initial deposit
(contract-call? 'SP...XYZ.treasury-vault deposit u100000000)  ;; 100 STX

;; 3. Write first option
(contract-call? 'SP...XYZ.treasury-vault write-covered-call
    u2400000 u60000 u1000000 u4320 'SP2BUYER...)
```

---

## 💼 Examples

### Example 1: Basic DAO Setup

```clarity
;; Setup a 3-member DAO
(add-shares 'SP2ALICE... u500)
(add-shares 'SP2BOB... u300)
(add-shares 'SP2CAROL... u200)

;; Deposit treasury
(deposit u50000000)  ;; 50 STX

;; Write conservative covered calls (25% OTM, 30 days)
(write-covered-call u2500000 u50000 u1000000 u4320 'SP2BUYER1...)
(write-covered-call u2500000 u50000 u1000000 u4320 'SP2BUYER2...)

;; Expected monthly yield: ~0.1 STX on 2 STX = 5% per month
```

### Example 2: Proposal Workflow

```clarity
;; Member creates proposal to fund marketing
(create-proposal
    "Q2 Marketing Budget: 10 STX"
    u10000000
    'SP2MARKETING-TEAM...
    u1008)  ;; 1 week voting

;; Members vote
(vote-on-proposal u0 true)   ;; Alice: yes (500 shares)
(vote-on-proposal u0 true)   ;; Bob: yes (300 shares)
(vote-on-proposal u0 false)  ;; Carol: no (200 shares)

;; After 1 week, execute (800 yes vs 200 no = 80% approval)
(execute-proposal u0)  ;; Transfers 10 STX to marketing team
```

### Example 3: Monthly Yield Strategy

```clarity
;; Deploy 20 STX across multiple options
;; Target: 3% monthly yield = 0.6 STX income

;; Week 1: Covered calls
(write-covered-call u2400000 u50000 u1000000 u720 buyer)  ;; 5 STX deployed
(write-covered-call u2500000 u45000 u1000000 u720 buyer)
(write-covered-call u2600000 u40000 u1000000 u720 buyer)

;; Week 2: Cash-secured puts
(write-cash-secured-put u1800000 u35000 u1800000 u720 buyer)  ;; 5.4 STX deployed
(write-cash-secured-put u1700000 u40000 u1700000 u720 buyer)

;; Total: 10.4 STX deployed, 0.21 STX premium = 2% monthly
;; After 30 days: Settle expired options, repeat strategy
```

---

## ❓ FAQ

### General Questions

**Q: What is a covered call?**  
A: You sell the right for someone to buy your asset at a specific price (strike). You keep the premium regardless of outcome.

**Q: What is a cash-secured put?**  
A: You sell the right for someone to sell you an asset at a specific price. You must have cash ready to buy. You keep premium regardless.

**Q: Is this risky?**  
A: These are conservative strategies. Worst case in covered call: you sell at profit. Worst case in put: you buy at discount.

**Q: What returns can I expect?**  
A: Conservative strategies: 12-24% APY. Moderate: 36-48% APY. Aggressive: 60%+ APY (higher risk).

### Technical Questions

**Q: Which blockchain is this on?**  
A: Stacks blockchain, which settles on Bitcoin for security.

**Q: What language is this written in?**  
A: Clarity - Stacks' smart contract language (decidable, non-Turing complete).

**Q: Can the contract be upgraded?**  
A: No, Clarity contracts are immutable. Deploy new version and migrate via governance if needed.

**Q: How do block heights work?**  
A: ~144 blocks per day. Use `u4320` for 30 days, `u1440` for 10 days, etc.

### Governance Questions

**Q: Who can vote?**  
A: Any member with shares added by the contract owner.

**Q: What percentage is needed to pass?**  
A: >50% of total shares must vote yes.

**Q: Can I change my vote?**  
A: No, votes are final once cast.

**Q: How long do votes last?**  
A: Voting period is set per-proposal (typically 1-7 days).

---

## 🤝 Contributing

Contributions welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Test thoroughly
4. Submit a pull request

---

## 📞 Support

- **Documentation**: See DEPLOYMENT.md for detailed setup
- **Testing**: See console-tests.clar for testing guide
- **Issues**: Open an issue on GitHub
- **Stacks Forum**: https://forum.stacks.org

---

## 🎯 Roadmap

- [ ] Add support for multiple asset types
- [ ] Implement option spreads (bull/bear)
- [ ] Add automated strategy rebalancing
- [ ] Create web interface for DAO dashboard
- [ ] Integrate with DeFi protocols
- [ ] Add emergency pause functionality
- [ ] Implement time-locked withdrawals

---

**Built with ❤️ for the Stacks ecosystem**

⭐ Star this repo if you find it useful!