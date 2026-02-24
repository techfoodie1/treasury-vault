import { Clarinet, Tx, Chain, Account, types } from 'https://deno.land/x/clarinet@v1.5.4/index.ts';
import { assertEquals } from 'https://deno.land/std@0.170.0/testing/asserts.ts';

// ============================================================================
// TREASURY MANAGEMENT TESTS
// ============================================================================

Clarinet.test({
    name: "Ensure that users can deposit STX to treasury",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const depositAmount = 10000000; // 10 STX
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'deposit',
                [types.uint(depositAmount)],
                deployer.address
            )
        ]);
        
        block.receipts[0].result.expectOk().expectBool(true);
        
        // Verify balance
        let balance = chain.callReadOnlyFn(
            'treasury-vault',
            'get-treasury-balance',
            [],
            deployer.address
        );
        balance.result.expectOk().expectUint(depositAmount);
    },
});

Clarinet.test({
    name: "Ensure deposit fails with zero amount",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'deposit',
                [types.uint(0)],
                deployer.address
            )
        ]);
        
        block.receipts[0].result.expectErr().expectUint(101); // ERR-INVALID-AMOUNT
    },
});

Clarinet.test({
    name: "Ensure multiple deposits accumulate correctly",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        
        let block = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', [types.uint(5000000)], deployer.address),
            Tx.contractCall('treasury-vault', 'deposit', [types.uint(3000000)], deployer.address),
            Tx.contractCall('treasury-vault', 'deposit', [types.uint(2000000)], deployer.address),
        ]);
        
        block.receipts.forEach(receipt => receipt.result.expectOk());
        
        let balance = chain.callReadOnlyFn(
            'treasury-vault',
            'get-treasury-balance',
            [],
            deployer.address
        );
        balance.result.expectOk().expectUint(10000000); // Total: 10 STX
    },
});

// ============================================================================
// GOVERNANCE TESTS
// ============================================================================

Clarinet.test({
    name: "Ensure contract owner can add shares to members",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const member1 = accounts.get('wallet_1')!;
        const member2 = accounts.get('wallet_2')!;
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'add-shares',
                [types.principal(member1.address), types.uint(500)],
                deployer.address
            ),
            Tx.contractCall(
                'treasury-vault',
                'add-shares',
                [types.principal(member2.address), types.uint(300)],
                deployer.address
            ),
        ]);
        
        block.receipts[0].result.expectOk().expectBool(true);
        block.receipts[1].result.expectOk().expectBool(true);
        
        // Verify total shares
        let totalShares = chain.callReadOnlyFn(
            'treasury-vault',
            'get-total-shares',
            [],
            deployer.address
        );
        totalShares.result.expectOk().expectUint(800);
    },
});

Clarinet.test({
    name: "Ensure non-owner cannot add shares",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const member1 = accounts.get('wallet_1')!;
        const member2 = accounts.get('wallet_2')!;
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'add-shares',
                [types.principal(member2.address), types.uint(100)],
                member1.address // Non-owner trying to add shares
            ),
        ]);
        
        block.receipts[0].result.expectErr().expectUint(100); // ERR-NOT-AUTHORIZED
    },
});

Clarinet.test({
    name: "Ensure members can create proposals",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const member1 = accounts.get('wallet_1')!;
        const recipient = accounts.get('wallet_2')!;
        
        // Setup: Add shares and deposit funds
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'add-shares', 
                [types.principal(member1.address), types.uint(500)], deployer.address),
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
        ]);
        
        setup.receipts.forEach(receipt => receipt.result.expectOk());
        
        // Create proposal
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'create-proposal',
                [
                    types.ascii("Fund development team"),
                    types.uint(500000),
                    types.principal(recipient.address),
                    types.uint(144) // 1 day voting period
                ],
                member1.address
            ),
        ]);
        
        block.receipts[0].result.expectOk().expectUint(0); // Proposal ID 0
    },
});

Clarinet.test({
    name: "Ensure non-members cannot create proposals",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const nonMember = accounts.get('wallet_1')!;
        const recipient = accounts.get('wallet_2')!;
        
        // Setup: Only deposit, don't add shares
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
        ]);
        
        // Try to create proposal without shares
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'create-proposal',
                [
                    types.ascii("Unauthorized proposal"),
                    types.uint(500000),
                    types.principal(recipient.address),
                    types.uint(144)
                ],
                nonMember.address
            ),
        ]);
        
        block.receipts[0].result.expectErr().expectUint(100); // ERR-NOT-AUTHORIZED
    },
});

Clarinet.test({
    name: "Ensure members can vote on proposals",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const member1 = accounts.get('wallet_1')!;
        const member2 = accounts.get('wallet_2')!;
        const recipient = accounts.get('wallet_3')!;
        
        // Setup
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'add-shares', 
                [types.principal(member1.address), types.uint(600)], deployer.address),
            Tx.contractCall('treasury-vault', 'add-shares', 
                [types.principal(member2.address), types.uint(400)], deployer.address),
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
        ]);
        
        // Create proposal
        let proposalBlock = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'create-proposal',
                [
                    types.ascii("Fund project"),
                    types.uint(1000000),
                    types.principal(recipient.address),
                    types.uint(144)
                ],
                member1.address
            ),
        ]);
        
        // Vote on proposal
        let voteBlock = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'vote-on-proposal',
                [types.uint(0), types.bool(true)], // Yes vote
                member1.address
            ),
            Tx.contractCall('treasury-vault', 'vote-on-proposal',
                [types.uint(0), types.bool(false)], // No vote
                member2.address
            ),
        ]);
        
        voteBlock.receipts[0].result.expectOk().expectBool(true);
        voteBlock.receipts[1].result.expectOk().expectBool(true);
        
        // Check proposal votes
        let proposal = chain.callReadOnlyFn(
            'treasury-vault',
            'get-proposal',
            [types.uint(0)],
            deployer.address
        );
        
        let proposalData = proposal.result.expectOk().expectSome();
        assertEquals(proposalData['yes-votes'], types.uint(600));
        assertEquals(proposalData['no-votes'], types.uint(400));
    },
});

Clarinet.test({
    name: "Ensure members cannot vote twice",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const member1 = accounts.get('wallet_1')!;
        const recipient = accounts.get('wallet_2')!;
        
        // Setup
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'add-shares', 
                [types.principal(member1.address), types.uint(500)], deployer.address),
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
            Tx.contractCall('treasury-vault', 'create-proposal',
                [types.ascii("Test"), types.uint(1000000), 
                 types.principal(recipient.address), types.uint(144)],
                member1.address
            ),
        ]);
        
        // Vote twice
        let voteBlock = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'vote-on-proposal',
                [types.uint(0), types.bool(true)], member1.address),
            Tx.contractCall('treasury-vault', 'vote-on-proposal',
                [types.uint(0), types.bool(false)], member1.address), // Try to vote again
        ]);
        
        voteBlock.receipts[0].result.expectOk();
        voteBlock.receipts[1].result.expectErr().expectUint(106); // ERR-ALREADY-EXERCISED
    },
});

// ============================================================================
// COVERED CALL OPTION TESTS
// ============================================================================

Clarinet.test({
    name: "Ensure owner can write covered call options",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const buyer = accounts.get('wallet_1')!;
        
        // Setup: Deposit funds
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
        ]);
        
        // Write covered call
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'write-covered-call',
                [
                    types.uint(2500000),  // Strike: 2.50 STX
                    types.uint(50000),    // Premium: 0.05 STX
                    types.uint(1000000),  // Collateral: 1 STX
                    types.uint(1440),     // Expiry: 10 days
                    types.principal(buyer.address)
                ],
                deployer.address
            ),
        ]);
        
        block.receipts[0].result.expectOk().expectUint(0); // Option ID 0
        
        // Verify balance updated (gained premium, lost collateral)
        let balance = chain.callReadOnlyFn(
            'treasury-vault',
            'get-treasury-balance',
            [],
            deployer.address
        );
        // 10000000 - 1000000 + 50000 = 9050000
        balance.result.expectOk().expectUint(9050000);
    },
});

Clarinet.test({
    name: "Ensure covered call fails with insufficient balance",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const buyer = accounts.get('wallet_1')!;
        
        // Setup: Small deposit
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(500000)], deployer.address), // Only 0.5 STX
        ]);
        
        // Try to write option requiring 1 STX collateral
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'write-covered-call',
                [
                    types.uint(2500000),
                    types.uint(50000),
                    types.uint(1000000),  // Need 1 STX but only have 0.5
                    types.uint(1440),
                    types.principal(buyer.address)
                ],
                deployer.address
            ),
        ]);
        
        block.receipts[0].result.expectErr().expectUint(102); // ERR-INSUFFICIENT-BALANCE
    },
});

Clarinet.test({
    name: "Ensure non-owner cannot write covered calls",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const nonOwner = accounts.get('wallet_1')!;
        const buyer = accounts.get('wallet_2')!;
        
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
        ]);
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'write-covered-call',
                [
                    types.uint(2500000),
                    types.uint(50000),
                    types.uint(1000000),
                    types.uint(1440),
                    types.principal(buyer.address)
                ],
                nonOwner.address // Non-owner trying to write option
            ),
        ]);
        
        block.receipts[0].result.expectErr().expectUint(100); // ERR-NOT-AUTHORIZED
    },
});

// ============================================================================
// CASH-SECURED PUT OPTION TESTS
// ============================================================================

Clarinet.test({
    name: "Ensure owner can write cash-secured put options",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const buyer = accounts.get('wallet_1')!;
        
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
        ]);
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'write-cash-secured-put',
                [
                    types.uint(1500000),  // Strike: 1.50 STX
                    types.uint(40000),    // Premium: 0.04 STX
                    types.uint(1500000),  // Collateral: 1.50 STX
                    types.uint(1440),
                    types.principal(buyer.address)
                ],
                deployer.address
            ),
        ]);
        
        block.receipts[0].result.expectOk().expectUint(0); // Option ID 0
        
        let balance = chain.callReadOnlyFn(
            'treasury-vault',
            'get-treasury-balance',
            [],
            deployer.address
        );
        // 10000000 - 1500000 + 40000 = 8540000
        balance.result.expectOk().expectUint(8540000);
    },
});

Clarinet.test({
    name: "Ensure can write multiple options",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const buyer = accounts.get('wallet_1')!;
        
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(20000000)], deployer.address), // 20 STX
        ]);
        
        let block = chain.mineBlock([
            // Write 3 covered calls
            Tx.contractCall('treasury-vault', 'write-covered-call',
                [types.uint(2500000), types.uint(50000), types.uint(1000000), 
                 types.uint(1440), types.principal(buyer.address)],
                deployer.address
            ),
            Tx.contractCall('treasury-vault', 'write-covered-call',
                [types.uint(2600000), types.uint(45000), types.uint(1000000), 
                 types.uint(1440), types.principal(buyer.address)],
                deployer.address
            ),
            // Write 1 cash-secured put
            Tx.contractCall('treasury-vault', 'write-cash-secured-put',
                [types.uint(1500000), types.uint(40000), types.uint(1500000), 
                 types.uint(1440), types.principal(buyer.address)],
                deployer.address
            ),
        ]);
        
        block.receipts[0].result.expectOk().expectUint(0); // Option ID 0
        block.receipts[1].result.expectOk().expectUint(1); // Option ID 1
        block.receipts[2].result.expectOk().expectUint(2); // Option ID 2
    },
});

// ============================================================================
// OPTION DATA RETRIEVAL TESTS
// ============================================================================

Clarinet.test({
    name: "Ensure can retrieve option details",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const buyer = accounts.get('wallet_1')!;
        
        let setup = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(10000000)], deployer.address),
            Tx.contractCall('treasury-vault', 'write-covered-call',
                [types.uint(2500000), types.uint(50000), types.uint(1000000), 
                 types.uint(1440), types.principal(buyer.address)],
                deployer.address
            ),
        ]);
        
        let optionData = chain.callReadOnlyFn(
            'treasury-vault',
            'get-option',
            [types.uint(0)],
            deployer.address
        );
        
        let option = optionData.result.expectOk().expectSome();
        assertEquals(option['strike-price'], types.uint(2500000));
        assertEquals(option['premium'], types.uint(50000));
        assertEquals(option['collateral'], types.uint(1000000));
        assertEquals(option['option-type'], types.bool(true)); // true = call
        assertEquals(option['active'], types.bool(true));
        assertEquals(option['exercised'], types.bool(false));
    },
});

// ============================================================================
// OWNERSHIP TESTS
// ============================================================================

Clarinet.test({
    name: "Ensure owner can transfer ownership",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const deployer = accounts.get('deployer')!;
        const newOwner = accounts.get('wallet_1')!;
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'transfer-ownership',
                [types.principal(newOwner.address)],
                deployer.address
            ),
        ]);
        
        block.receipts[0].result.expectOk().expectBool(true);
        
        // Verify new owner can perform owner actions
        let depositBlock = chain.mineBlock([
            Tx.contractCall('treasury-vault', 'deposit', 
                [types.uint(1000000)], newOwner.address),
            Tx.contractCall('treasury-vault', 'add-shares',
                [types.principal(deployer.address), types.uint(100)],
                newOwner.address // New owner adding shares
            ),
        ]);
        
        depositBlock.receipts[1].result.expectOk().expectBool(true);
    },
});

Clarinet.test({
    name: "Ensure non-owner cannot transfer ownership",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const nonOwner = accounts.get('wallet_1')!;
        const targetOwner = accounts.get('wallet_2')!;
        
        let block = chain.mineBlock([
            Tx.contractCall(
                'treasury-vault',
                'transfer-ownership',
                [types.principal(targetOwner.address)],
                nonOwner.address
            ),
        ]);
        
        block.receipts[0].result.expectErr().expectUint(100); // ERR-NOT-AUTHORIZED
    },
});