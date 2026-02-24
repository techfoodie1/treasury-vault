;; Treasury Vault - DAO Treasury Management with Options-based Yield Generation
;; A conservative yield generation system using covered calls and cash-secured puts

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-INVALID-AMOUNT (err u101))
(define-constant ERR-INSUFFICIENT-BALANCE (err u102))
(define-constant ERR-OPTION-NOT-FOUND (err u103))
(define-constant ERR-OPTION-EXPIRED (err u104))
(define-constant ERR-OPTION-NOT-EXPIRED (err u105))
(define-constant ERR-ALREADY-EXERCISED (err u106))
(define-constant ERR-INVALID-STRIKE (err u107))
(define-constant ERR-INVALID-EXPIRY (err u108))

;; Contract owner
(define-data-var contract-owner principal tx-sender)

;; Treasury balance
(define-data-var treasury-balance uint u0)

;; Option counter for unique IDs
(define-data-var option-nonce uint u0)

;; Option types: true = call, false = put
(define-map options
    { option-id: uint }
    {
        option-type: bool,
        strike-price: uint,
        premium: uint,
        collateral: uint,
        expiry-height: uint,
        buyer: principal,
        exercised: bool,
        active: bool
    }
)

;; TrackDAO member voting power
(define-map member-shares
    { member: principal }
    { shares: uint }
)

;; Total shares for governance
(define-data-var total-shares uint u0)

;; Governance proposal structure
(define-map proposals
    { proposal-id: uint }
    {
        proposer: principal,
        description: (string-ascii 256),
        amount: uint,
        recipient: principal,
        yes-votes: uint,
        no-votes: uint,
        end-height: uint,
        executed: bool
    }
)

(define-data-var proposal-nonce uint u0)

;; Vote tracking
(define-map votes
    { proposal-id: uint, voter: principal }
    { vote: bool }
)

;; Read-only functions

(define-read-only (get-treasury-balance)
    (ok (var-get treasury-balance))
)

(define-read-only (get-option (option-id uint))
    (ok (map-get? options { option-id: option-id }))
)

(define-read-only (get-member-shares (member principal))
    (default-to { shares: u0 } (map-get? member-shares { member: member }))
)

(define-read-only (get-total-shares)
    (ok (var-get total-shares))
)

(define-read-only (is-owner)
    (ok (is-eq tx-sender (var-get contract-owner)))
)

(define-read-only (get-proposal (proposal-id uint))
    (ok (map-get? proposals { proposal-id: proposal-id }))
)

;; Private functions

(define-private (is-authorized)
    (is-eq tx-sender (var-get contract-owner))
)

;; Public functions

;; Deposit funds to treasury
(define-public (deposit (amount uint))
    (begin
        (asserts! (> amount u0) ERR-INVALID-AMOUNT)
        (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
        (var-set treasury-balance (+ (var-get treasury-balance) amount))
        (ok true)
    )
)

;; Add governance shares to member
(define-public (add-shares (member principal) (shares uint))
    (begin
        (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
        (asserts! (> shares u0) ERR-INVALID-AMOUNT)
        (let
            (
                (current-shares (get shares (get-member-shares member)))
            )
            (map-set member-shares
                { member: member }
                { shares: (+ current-shares shares) }
            )
            (var-set total-shares (+ (var-get total-shares) shares))
            (ok true)
        )
    )
)

;; Write a covered call option (sell call, treasury owns underlying)
(define-public (write-covered-call (strike-price uint) (premium uint) (collateral uint) (expiry-height uint) (buyer principal))
    (begin
        (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
        (asserts! (> strike-price u0) ERR-INVALID-STRIKE)
        (asserts! (> premium u0) ERR-INVALID-AMOUNT)
        (asserts! (> collateral u0) ERR-INVALID-AMOUNT)
        (asserts! (> expiry-height stacks-block-height) ERR-INVALID-EXPIRY)
        (asserts! (>= (var-get treasury-balance) collateral) ERR-INSUFFICIENT-BALANCE)
        
        (let
            (
                (option-id (var-get option-nonce))
            )
            ;; Lock collateral
            (var-set treasury-balance (- (var-get treasury-balance) collateral))
            
            ;; Receive premium
            (try! (stx-transfer? premium buyer (as-contract tx-sender)))
            (var-set treasury-balance (+ (var-get treasury-balance) premium))
            
            ;; Create option
            (map-set options
                { option-id: option-id }
                {
                    option-type: true,
                    strike-price: strike-price,
                    premium: premium,
                    collateral: collateral,
                    expiry-height: expiry-height,
                    buyer: buyer,
                    exercised: false,
                    active: true
                }
            )
            
            (var-set option-nonce (+ option-id u1))
            (ok option-id)
        )
    )
)

;; Write a cash-secured put option (sell put, treasury has cash)
(define-public (write-cash-secured-put (strike-price uint) (premium uint) (collateral uint) (expiry-height uint) (buyer principal))
    (begin
        (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
        (asserts! (> strike-price u0) ERR-INVALID-STRIKE)
        (asserts! (> premium u0) ERR-INVALID-AMOUNT)
        (asserts! (> collateral u0) ERR-INVALID-AMOUNT)
        (asserts! (> expiry-height stacks-block-height) ERR-INVALID-EXPIRY)
        (asserts! (>= (var-get treasury-balance) collateral) ERR-INSUFFICIENT-BALANCE)
        
        (let
            (
                (option-id (var-get option-nonce))
            )
            ;; Lock collateral
            (var-set treasury-balance (- (var-get treasury-balance) collateral))
            
            ;; Receive premium
            (try! (stx-transfer? premium buyer (as-contract tx-sender)))
            (var-set treasury-balance (+ (var-get treasury-balance) premium))
            
            ;; Create option
            (map-set options
                { option-id: option-id }
                {
                    option-type: false,
                    strike-price: strike-price,
                    premium: premium,
                    collateral: collateral,
                    expiry-height: expiry-height,
                    buyer: buyer,
                    exercised: false,
                    active: true
                }
            )
            
            (var-set option-nonce (+ option-id u1))
            (ok option-id)
        )
    )
)

;; Exercise option (called by buyer)
(define-public (exercise-option (option-id uint))
    (let
        (
            (option-data (unwrap! (map-get? options { option-id: option-id }) ERR-OPTION-NOT-FOUND))
            (option-type (get option-type option-data))
            (strike-price (get strike-price option-data))
            (collateral (get collateral option-data))
            (expiry-height (get expiry-height option-data))
            (buyer (get buyer option-data))
            (exercised (get exercised option-data))
            (active (get active option-data))
        )
        (asserts! (is-eq tx-sender buyer) ERR-NOT-AUTHORIZED)
        (asserts! active ERR-OPTION-NOT-FOUND)
        (asserts! (not exercised) ERR-ALREADY-EXERCISED)
        (asserts! (<= stacks-block-height expiry-height) ERR-OPTION-EXPIRED)
        
        (if option-type
            ;; Call option exercise: buyer pays strike, receives collateral
            (begin
                (try! (stx-transfer? strike-price buyer (as-contract tx-sender)))
                (var-set treasury-balance (+ (var-get treasury-balance) strike-price))
                (try! (as-contract (stx-transfer? collateral tx-sender buyer)))
            )
            ;; Put option exercise: buyer delivers asset for strike price
            (begin
                (try! (stx-transfer? collateral buyer (as-contract tx-sender)))
                (try! (as-contract (stx-transfer? strike-price tx-sender buyer)))
            )
        )
        
        ;; Mark as exercised
        (map-set options
            { option-id: option-id }
            (merge option-data { exercised: true, active: false })
        )
        
        (ok true)
    )
)

;; Settle expired option (return collateral if not exercised)
(define-public (settle-expired-option (option-id uint))
    (let
        (
            (option-data (unwrap! (map-get? options { option-id: option-id }) ERR-OPTION-NOT-FOUND))
            (collateral (get collateral option-data))
            (expiry-height (get expiry-height option-data))
            (exercised (get exercised option-data))
            (active (get active option-data))
        )
        (asserts! active ERR-OPTION-NOT-FOUND)
        (asserts! (not exercised) ERR-ALREADY-EXERCISED)
        (asserts! (> stacks-block-height expiry-height) ERR-OPTION-NOT-EXPIRED)
        
        ;; Return collateral to treasury
        (var-set treasury-balance (+ (var-get treasury-balance) collateral))
        
        ;; Mark as inactive
        (map-set options
            { option-id: option-id }
            (merge option-data { active: false })
        )
        
        (ok true)
    )
)

;; Create governance proposal
(define-public (create-proposal (description (string-ascii 256)) (amount uint) (recipient principal) (voting-period uint))
    (let
        (
            (proposal-id (var-get proposal-nonce))
            (member-data (get-member-shares tx-sender))
        )
        (asserts! (> (get shares member-data) u0) ERR-NOT-AUTHORIZED)
        (asserts! (> amount u0) ERR-INVALID-AMOUNT)
        (asserts! (<= amount (var-get treasury-balance)) ERR-INSUFFICIENT-BALANCE)
        
        (map-set proposals
            { proposal-id: proposal-id }
            {
                proposer: tx-sender,
                description: description,
                amount: amount,
                recipient: recipient,
                yes-votes: u0,
                no-votes: u0,
                end-height: (+ stacks-block-height voting-period),
                executed: false
            }
        )
        
        (var-set proposal-nonce (+ proposal-id u1))
        (ok proposal-id)
    )
)

;; Vote on proposal
(define-public (vote-on-proposal (proposal-id uint) (vote-yes bool))
    (let
        (
            (proposal-data (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-OPTION-NOT-FOUND))
            (member-data (get-member-shares tx-sender))
            (voter-shares (get shares member-data))
            (has-voted (is-some (map-get? votes { proposal-id: proposal-id, voter: tx-sender })))
        )
        (asserts! (> voter-shares u0) ERR-NOT-AUTHORIZED)
        (asserts! (not has-voted) ERR-ALREADY-EXERCISED)
        (asserts! (<= stacks-block-height (get end-height proposal-data)) ERR-OPTION-EXPIRED)
        
        ;; Record vote
        (map-set votes
            { proposal-id: proposal-id, voter: tx-sender }
            { vote: vote-yes }
        )
        
        ;; Update vote counts
        (map-set proposals
            { proposal-id: proposal-id }
            (merge proposal-data
                (if vote-yes
                    { yes-votes: (+ (get yes-votes proposal-data) voter-shares), no-votes: (get no-votes proposal-data) }
                    { yes-votes: (get yes-votes proposal-data), no-votes: (+ (get no-votes proposal-data) voter-shares) }
                )
            )
        )
        
        (ok true)
    )
)

;; Execute approved proposal
(define-public (execute-proposal (proposal-id uint))
    (let
        (
            (proposal-data (unwrap! (map-get? proposals { proposal-id: proposal-id }) ERR-OPTION-NOT-FOUND))
            (yes-votes (get yes-votes proposal-data))
            (no-votes (get no-votes proposal-data))
            (total (var-get total-shares))
            (amount (get amount proposal-data))
            (recipient (get recipient proposal-data))
        )
        (asserts! (not (get executed proposal-data)) ERR-ALREADY-EXERCISED)
        (asserts! (> stacks-block-height (get end-height proposal-data)) ERR-OPTION-NOT-EXPIRED)
        
        ;; Check if proposal passed (>50% yes votes)
        (asserts! (> (* yes-votes u2) total) ERR-NOT-AUTHORIZED)
        
        ;; Execute transfer
        (try! (as-contract (stx-transfer? amount tx-sender recipient)))
        (var-set treasury-balance (- (var-get treasury-balance) amount))
        
        ;; Mark as executed
        (map-set proposals
            { proposal-id: proposal-id }
            (merge proposal-data { executed: true })
        )
        
        (ok true)
    )
)

;; Transfer ownership
(define-public (transfer-ownership (new-owner principal))
    (begin
        (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
        (var-set contract-owner new-owner)
        (ok true)
    )
)