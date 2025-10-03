import { useState } from 'react'
import { useAccount, useWalletClient } from 'wagmi'
import { ConnectKitButton } from 'connectkit'
import { lensClient, LENS_APP_ADDRESS } from './config'
import { createLitClient, authManager } from './lit-config'
import { evmAddress } from '@lens-protocol/client'
import { signMessageWith } from '@lens-protocol/client/viem'
import { WalletClientAuthenticator } from '@lit-protocol/auth'
import { createWalletClient, http } from 'viem'
import { chains } from '@lens-chain/sdk/viem'

const styles = {
  container: {
    minHeight: '100vh',
    background: '#0a0a0a',
    color: '#e0e0e0',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  header: {
    padding: '20px',
    borderBottom: '1px solid #222',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: '20px',
    fontWeight: '600',
    margin: 0,
  },
  main: {
    maxWidth: '1200px',
    margin: '40px auto',
    padding: '0 20px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '24px',
    marginTop: '24px',
  },
  card: {
    background: '#111',
    border: '1px solid #222',
    borderRadius: '12px',
    padding: '24px',
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: '500',
    marginBottom: '16px',
    color: '#fff',
  },
  input: {
    width: 'calc(100% - 24px)',
    padding: '12px',
    background: '#1a1a1a',
    border: '1px solid #333',
    borderRadius: '8px',
    color: '#e0e0e0',
    fontSize: '14px',
    marginBottom: '12px',
    boxSizing: 'border-box',
  },
  button: {
    width: 'calc(100% - 24px)',
    padding: '12px 24px',
    background: '#3396ff',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'opacity 0.2s',
    boxSizing: 'border-box',
  },
  buttonDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  success: {
    background: '#1a3a1a',
    border: '1px solid #4ade80',
    borderRadius: '8px',
    padding: '16px',
    marginTop: '16px',
  },
  error: {
    background: '#3a1a1a',
    border: '1px solid #ff6b6b',
    borderRadius: '8px',
    padding: '16px',
    marginTop: '16px',
  },
  successText: {
    color: '#4ade80',
    fontSize: '14px',
    margin: 0,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: '13px',
    margin: 0,
    lineHeight: '1.6',
  },
  label: {
    display: 'block',
    fontSize: '13px',
    color: '#888',
    marginBottom: '8px',
  },
  code: {
    background: '#1a1a1a',
    padding: '8px',
    borderRadius: '4px',
    fontFamily: 'monospace',
    fontSize: '12px',
    marginTop: '8px',
    wordBreak: 'break-all',
  },
}

export default function App() {
  const { address, isConnected } = useAccount()
  const { data: walletClient } = useWalletClient()

  // Wallet Login State
  const [walletLensAccount, setWalletLensAccount] = useState('')
  const [walletLoading, setWalletLoading] = useState(false)
  const [walletSuccess, setWalletSuccess] = useState(null)
  const [walletError, setWalletError] = useState(null)

  // PKP Login State
  const [pkpPublicKey, setPkpPublicKey] = useState('')
  const [pkpLensAccount, setPkpLensAccount] = useState('')
  const [pkpLoading, setPkpLoading] = useState(false)
  const [pkpError, setPkpError] = useState(null)

  const loginWithWallet = async () => {
    setWalletLoading(true)
    setWalletError(null)
    setWalletSuccess(null)

    try {
      const result = await lensClient.login({
        accountManager: {
          account: evmAddress(walletLensAccount.toLowerCase()),
          manager: evmAddress(address.toLowerCase()),
          app: evmAddress(LENS_APP_ADDRESS.toLowerCase()),
        },
        signMessage: signMessageWith(walletClient),
      })

      if (result.isOk()) {
        setWalletSuccess({
          account: walletLensAccount,
          manager: address,
        })
      } else {
        setWalletError(result.error.message)
      }
    } catch (err) {
      setWalletError(err.message)
    } finally {
      setWalletLoading(false)
    }
  }

  const loginWithPKP = async () => {
    setPkpLoading(true)
    setPkpError(null)

    try {
      // Step 1: Create Lit client
      console.log('🔌 Creating Lit client...')
      const litClient = await createLitClient()

      // Step 2: Authenticate wallet to get authData
      console.log('🔐 Authenticating wallet...')
      const authData = await WalletClientAuthenticator.authenticate(walletClient)

      // Step 3: Create PKP auth context
      console.log('🎯 Creating PKP auth context...')
      const normalizedPkpPubKey = pkpPublicKey.startsWith('0x') ? pkpPublicKey : `0x${pkpPublicKey}`

      const pkpAuthContext = await authManager.createPkpAuthContext({
        authData,
        pkpPublicKey: normalizedPkpPubKey,
        authConfig: {
          resources: [
            ['pkp-signing', '*'],
            ['lit-action-execution', '*']
          ],
          expiration: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(), // 24 hours
          statement: '',
          domain: window.location.origin,
        },
        litClient,
      })

      // Step 4: Get PKP Viem Account
      console.log('🔧 Getting PKP Viem account...')
      const pkpViemAccount = await litClient.getPkpViemAccount({
        pkpPublicKey: normalizedPkpPubKey,
        authContext: pkpAuthContext,
        chainConfig: chains.testnet,
      })

      const pkpAddress = pkpViemAccount.address
      console.log('✅ PKP Address:', pkpAddress)

      // Step 5: Create wallet client with PKP account
      const pkpWalletClient = createWalletClient({
        account: pkpViemAccount,
        chain: chains.testnet,
        transport: http(),
      })

      // Step 6: Try to login to Lens (this will fail with ERC-1271 error)
      console.log('🎯 Attempting Lens login with PKP...')
      const result = await lensClient.login({
        accountManager: {
          account: evmAddress(pkpLensAccount.toLowerCase()),
          manager: evmAddress(pkpAddress.toLowerCase()),
          app: evmAddress(LENS_APP_ADDRESS.toLowerCase()),
        },
        signMessage: signMessageWith(pkpWalletClient),
      })

      if (result.isErr()) {
        setPkpError({
          message: result.error.message,
          pkpAddress,
        })
      }
    } catch (err) {
      console.error('❌ PKP login error:', err)
      setPkpError({
        message: err.message,
        raw: err,
      })
    } finally {
      setPkpLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>🐛 Lit PKP + Lens Protocol Issue</h1>
        <ConnectKitButton />
      </header>

      <main style={styles.main}>
        {!isConnected ? (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <p style={{ fontSize: '16px', color: '#888' }}>Connect your wallet to start</p>
          </div>
        ) : (
          <>
            <div style={{
              background: '#1a1a1a',
              border: '1px solid #333',
              borderRadius: '8px',
              padding: '16px',
              marginBottom: '24px',
            }}>
              <div style={{ fontSize: '14px', color: '#666', marginBottom: '12px' }}>
                Connected: <span style={{ color: '#4ade80', fontFamily: 'monospace' }}>{address}</span>
              </div>
              <div style={{ fontSize: '12px', color: '#888', lineHeight: '1.6' }}>
                <div style={{ marginBottom: '8px', color: '#aaa' }}>
                  💰 <strong>Need test tokens?</strong>
                </div>
                <div style={{ marginBottom: '8px', paddingLeft: '12px' }}>
                  • Lit tokens: <a href="https://chronicle-yellowstone-faucet.getlit.dev/" target="_blank" rel="noopener noreferrer" style={{ color: '#3396ff' }}>Chronicle Yellowstone Faucet</a>
                </div>
                <div style={{ marginBottom: '12px', paddingLeft: '12px' }}>
                  • Lens GRASS: <a href="https://testnet.lenscan.io/faucet" target="_blank" rel="noopener noreferrer" style={{ color: '#3396ff' }}>Lens Testnet Faucet</a>
                </div>
                <div style={{ marginBottom: '8px', color: '#aaa' }}>
                  📝 <strong>How to test:</strong>
                </div>
                <div style={{ marginBottom: '4px' }}>
                  • <strong>Left:</strong> Enter Lens account → Login with your wallet (works ✅)
                </div>
                <div style={{ marginBottom: '4px' }}>
                  • <strong>Right:</strong> Get PKP from{' '}
                  <a
                    href="https://naga-v8-interactive-docs.vercel.app/eoa-auth"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#3396ff' }}
                  >
                    here
                  </a>
                  {' '}→ Enter PKP + Lens account → Login (fails ❌)
                </div>
              </div>
            </div>

            <div style={styles.grid}>
              {/* LEFT: Wallet Login (Works) */}
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>✅ Direct Wallet Login</h2>

                <label style={styles.label}>Lens Account Address</label>
                <input
                  type="text"
                  style={styles.input}
                  placeholder="0x..."
                  value={walletLensAccount}
                  onChange={(e) => setWalletLensAccount(e.target.value)}
                />

                <button
                  style={{
                    ...styles.button,
                    ...(walletLoading || !walletLensAccount ? styles.buttonDisabled : {}),
                  }}
                  onClick={loginWithWallet}
                  disabled={walletLoading || !walletLensAccount}
                >
                  {walletLoading ? 'Logging in...' : 'Login as Manager'}
                </button>

                {walletSuccess && (
                  <div style={styles.success}>
                    <p style={styles.successText}>✅ Login Successful!</p>
                    <div style={styles.code}>
                      <div>Account: {walletSuccess.account}</div>
                      <div>Manager: {walletSuccess.manager}</div>
                    </div>
                  </div>
                )}

                {walletError && (
                  <div style={styles.error}>
                    <p style={styles.errorText}>{walletError}</p>
                  </div>
                )}
              </div>

              {/* RIGHT: PKP Login (Fails) */}
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>❌ PKP Login</h2>

                <label style={styles.label}>PKP Public Key</label>
                <input
                  type="text"
                  style={styles.input}
                  placeholder="0x04..."
                  value={pkpPublicKey}
                  onChange={(e) => setPkpPublicKey(e.target.value)}
                />

                <label style={styles.label}>Lens Account Address</label>
                <input
                  type="text"
                  style={styles.input}
                  placeholder="0x..."
                  value={pkpLensAccount}
                  onChange={(e) => setPkpLensAccount(e.target.value)}
                />

                <button
                  style={{
                    ...styles.button,
                    background: '#8b5cf6',
                    ...(pkpLoading || !pkpPublicKey || !pkpLensAccount ? styles.buttonDisabled : {}),
                  }}
                  onClick={loginWithPKP}
                  disabled={pkpLoading || !pkpPublicKey || !pkpLensAccount}
                >
                  {pkpLoading ? 'Logging in...' : 'Login with PKP'}
                </button>

                {pkpError && (
                  <div style={styles.error}>
                    <p style={{ ...styles.errorText, fontWeight: '600', marginBottom: '8px' }}>
                      ❌ ERC-1271 Error
                    </p>
                    {pkpError.pkpAddress && (
                      <div style={styles.code}>
                        <div>PKP Address: {pkpError.pkpAddress}</div>
                      </div>
                    )}
                    <p style={{ ...styles.errorText, marginTop: '12px' }}>{pkpError.message}</p>
                  </div>
                )}
              </div>
            </div>

            <div style={{ marginTop: '40px', padding: '20px', background: '#111', borderRadius: '12px', border: '1px solid #333' }}>
              <h3 style={{ fontSize: '15px', margin: '0 0 12px 0' }}>📝 Bug Summary</h3>
              <ul style={{ fontSize: '13px', color: '#888', lineHeight: '1.8', margin: 0, paddingLeft: '20px' }}>
                <li>Wallet login works ✅ - Wallets have bytecode or are EOAs that Lens accepts</li>
                <li>PKP login fails ❌ - PKPs have no bytecode (0x) so Lens rejects them as "not valid ERC1271 address"</li>
                <li>PKPs can sign messages perfectly, but Lens checks for <code>isValidSignature()</code> function on-chain</li>
                <li>Solution: PKPs need to be wrapped in a smart contract wallet that implements ERC-1271</li>
              </ul>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
