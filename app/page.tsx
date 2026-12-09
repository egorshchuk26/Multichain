'use client'

import { useState } from 'react'
import { formatUnits, getAddress, getContract, parseGwei } from 'viem'
import { sepolia } from 'viem/chains'
import { connectWallet, publicClient } from './client'
import { nftAbi, wethAbi } from './abi'

function Result({value}: {value: string}) {
  return <p role="status">{value}</p>
}

function useOperation(initial = '') {
  const [status, setStatus] = useState(initial)
  const [pending, setPending] = useState(false)
  async function run(operation: () => Promise<string>) {
    setPending(true)
    try { setStatus(await operation()) }
    catch (error) { setStatus(error instanceof Error ? error.message : String(error)) }
    finally { setPending(false) }
  }
  return {status, pending, run, setStatus}
}

function Wallet() {
  const {status, pending, run} = useOperation('Disconnected')
  return <section className="card">
    <button disabled={pending} onClick={() => run(async () => {
      const [address] = await connectWallet().requestAddresses()
      if (!address) throw new Error('Select an account.')
      const balance = await publicClient.getBalance({address})
      return `${address} · Balance: ${balance} Wei`
    })}>Connect Wallet</button>
    <Result value={status} />
  </section>
}

function Transaction() {
  const [amount, setAmount] = useState('')
  const [recipient, setRecipient] = useState('')
  const {status, pending, run, setStatus} = useOperation()
  async function send() {
    const to = getAddress(recipient.trim())
    if (!/^\d+(\.\d{1,9})?$/.test(amount.trim())) throw new Error('Enter a GWei amount with at most 9 decimal places.')
    const value = parseGwei(amount.trim())
    if (value <= 0n) throw new Error('Enter an amount above zero.')
    const wallet = connectWallet()
    if (await wallet.getChainId() !== sepolia.id) throw new Error('Switch MetaMask to Sepolia.')
    const [account] = await wallet.requestAddresses()
    if (!account) throw new Error('Select an account.')
    const hash = await wallet.sendTransaction({account, to, value})
    setStatus(`Submitted: ${hash}`)
    const receipt = await publicClient.waitForTransactionReceipt({hash})
    return `${receipt.status === 'success' ? 'Confirmed' : 'Reverted'}: ${hash}`
  }
  return <section className="card">
    <label>Amount (GWei)<input value={amount} onChange={event => setAmount(event.target.value)} /></label>
    <label>Recipient<input value={recipient} onChange={event => setRecipient(event.target.value)} /></label>
    <button disabled={pending} onClick={() => run(send)}>Send Transaction</button>
    <Result value={status} />
  </section>
}

function TokenInfo() {
  const [address, setAddress] = useState('0xae2a37b60b7af7fcca8167df617f82a34f22719c')
  const [tokenId, setTokenId] = useState('1')
  const {status, pending, run} = useOperation()
  async function read() {
    if (!/^\d+$/.test(tokenId)) throw new Error('Enter an unsigned integer token ID.')
    const contract = getContract({address: getAddress(address.trim()), abi: nftAbi, client: publicClient})
    const [name, symbol, owner] = await Promise.all([
      contract.read.name(), contract.read.symbol(), contract.read.ownerOf([BigInt(tokenId)]),
    ])
    return `${name} (${symbol}) · Owner of #${tokenId}: ${owner}`
  }
  return <section className="card">
    <label>Contract address<input value={address} onChange={event => setAddress(event.target.value)} /></label>
    <label>Token ID<input value={tokenId} onChange={event => setTokenId(event.target.value)} /></label>
    <button disabled={pending} onClick={() => run(read)}>Token Info</button>
    <Result value={status} />
  </section>
}

function WrappedEther() {
  const [account, setAccount] = useState('')
  const {status, pending, run} = useOperation()
  async function read() {
    const address = getAddress(account.trim())
    const contract = getContract({address: '0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9', abi: wethAbi, client: publicClient})
    const [balance, decimals, symbol] = await Promise.all([
      contract.read.balanceOf([address]), contract.read.decimals(), contract.read.symbol(),
    ])
    return `${formatUnits(balance, decimals)} ${symbol}`
  }
  return <section className="card">
    <label>Account<input value={account} onChange={event => setAccount(event.target.value)} /></label>
    <button disabled={pending} onClick={() => run(read)}>Read WETH Balance</button>
    <Result value={status} />
  </section>
}

export default function Home() {
  return <main className="mx-auto max-w-3xl p-4">
    <h1 className="text-2xl">Multichain dApps · Sepolia</h1>
    <Wallet /><Transaction /><TokenInfo /><WrappedEther />
  </main>
}
