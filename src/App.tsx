import React, { useState, useEffect, useMemo } from 'react';
import { Settings, Search, Download, Layers, Share2, ZoomIn, ZoomOut, Maximize, Printer, HelpCircle } from 'lucide-react';
import { formatUnits } from 'ethers';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { BlockchainService } from './lib/blockchain';
import { TransferEvent, GraphData, Node, Link } from './types';
import Graph from './components/Graph';
import Sidebar from './components/Sidebar';

const DEFAULT_RPC = "https://pol79729.allnodes.me:8545/fiBUP22lpmCFIeuv";
const DEFAULT_TOKEN = "0xc2132D05D31c914a87C6611C10748AEb04B58e8F"; // USDT on Polygon
const DEFAULT_USER = "0xcf760d1fcc6fb9f346b20de6470c9d48becde006";

export default function App() {
  // Configuration State
  const [rpcUrl, setRpcUrl] = useState(DEFAULT_RPC);
  const [tokenAddress, setTokenAddress] = useState(DEFAULT_TOKEN);
  const [userAddress, setUserAddress] = useState(DEFAULT_USER);
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 7), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Data State
  const [transfers, setTransfers] = useState<TransferEvent[]>([]);
  const [tokenMetadata, setTokenMetadata] = useState({ decimals: 6, symbol: 'USDT', name: 'Tether USD' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter State
  const [checkedSenders, setCheckedSenders] = useState<Set<string>>(new Set());
  const [checkedRecipients, setCheckedRecipients] = useState<Set<string>>(new Set());

  const blockchain = useMemo(() => new BlockchainService(rpcUrl), [rpcUrl]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Beijing time is UTC+8
      const start = startOfDay(new Date(startDate));
      const end = endOfDay(new Date(endDate));

      const [fromBlock, toBlock] = await blockchain.getBlockRange(start, end);
      const [metadata, logs] = await Promise.all([
        blockchain.fetchTokenMetadata(tokenAddress),
        blockchain.fetchTransfers(tokenAddress, userAddress, fromBlock, toBlock)
      ]);

      setTokenMetadata(metadata);
      setTransfers(logs);
      
      // Initially check all
      const senders = new Set(logs.filter(l => l.to.toLowerCase() === userAddress.toLowerCase()).map(l => l.from));
      const recipients = new Set(logs.filter(l => l.from.toLowerCase() === userAddress.toLowerCase()).map(l => l.to));
      setCheckedSenders(senders);
      setCheckedRecipients(recipients);

    } catch (err: any) {
      setError(err.message || "Failed to fetch data");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userAddress, tokenAddress, startDate, endDate]);

  // Aggregate Data for Tables
  const tableData = useMemo(() => {
    const sendersMap = new Map<string, { txn: number; amount: bigint }>();
    const recipientsMap = new Map<string, { txn: number; amount: bigint }>();

    transfers.forEach(t => {
      const isIncoming = t.to.toLowerCase() === userAddress.toLowerCase();
      const otherAddr = isIncoming ? t.from : t.to;
      const map = isIncoming ? sendersMap : recipientsMap;

      const current = map.get(otherAddr) || { txn: 0, amount: 0n };
      map.set(otherAddr, {
        txn: current.txn + 1,
        amount: current.amount + t.value
      });
    });

    const senders = Array.from(sendersMap.entries()).map(([addr, data]) => ({
      address: addr,
      txn: data.txn,
      amount: formatUnits(data.amount, tokenMetadata.decimals),
      checked: checkedSenders.has(addr)
    }));

    const recipients = Array.from(recipientsMap.entries()).map(([addr, data]) => ({
      address: addr,
      txn: data.txn,
      amount: formatUnits(data.amount, tokenMetadata.decimals),
      checked: checkedRecipients.has(addr)
    }));

    return { senders, recipients };
  }, [transfers, userAddress, tokenMetadata, checkedSenders, checkedRecipients]);

  // Prepare Graph Data
  const graphData = useMemo<GraphData>(() => {
    const nodes: Node[] = [{ id: userAddress.toLowerCase(), label: userAddress, isCentral: true }];
    const links: Link[] = [];

    const filteredTransfers = transfers.filter(t => {
      const isIncoming = t.to.toLowerCase() === userAddress.toLowerCase();
      return isIncoming ? checkedSenders.has(t.from) : checkedRecipients.has(t.to);
    });

    const linkMap = new Map<string, { value: bigint; count: number }>();

    filteredTransfers.forEach(t => {
      const key = `${t.from.toLowerCase()}-${t.to.toLowerCase()}`;
      const current = linkMap.get(key) || { value: 0n, count: 0 };
      linkMap.set(key, {
        value: current.value + t.value,
        count: current.count + 1
      });
    });

    const nodeIds = new Set([userAddress.toLowerCase()]);

    linkMap.forEach((data, key) => {
      const [from, to] = key.split('-');
      if (!nodeIds.has(from)) {
        nodes.push({ id: from, label: from });
        nodeIds.add(from);
      }
      if (!nodeIds.has(to)) {
        nodes.push({ id: to, label: to });
        nodeIds.add(to);
      }

      links.push({
        source: from,
        target: to,
        value: data.value,
        count: data.count,
        label: `${formatUnits(data.value, tokenMetadata.decimals)} ${tokenMetadata.symbol}`
      });
    });

    return { nodes, links };
  }, [transfers, userAddress, checkedSenders, checkedRecipients, tokenMetadata]);

  const toggleSender = (addr: string) => {
    const next = new Set(checkedSenders);
    if (next.has(addr)) next.delete(addr);
    else next.add(addr);
    setCheckedSenders(next);
  };

  const toggleRecipient = (addr: string) => {
    const next = new Set(checkedRecipients);
    if (next.has(addr)) next.delete(addr);
    else next.add(addr);
    setCheckedRecipients(next);
  };

  return (
    <div className="flex flex-col h-screen bg-white font-sans text-slate-900">
      {/* Top Navigation Bar */}
      <header className="h-14 border-b border-slate-200 flex items-center justify-between px-6 bg-white z-10">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">M</div>
            <span className="font-bold text-lg tracking-tight">MistTrack</span>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-slate-100 rounded-lg px-3 py-1.5 border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase">User</span>
              <input 
                type="text" 
                value={userAddress}
                onChange={(e) => setUserAddress(e.target.value)}
                placeholder="Enter user address"
                className="bg-transparent text-xs font-mono w-48 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 bg-slate-100 rounded-lg px-3 py-1.5 border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Token</span>
              <input 
                type="text" 
                value={tokenAddress}
                onChange={(e) => setTokenAddress(e.target.value)}
                className="bg-transparent text-xs font-mono w-48 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 bg-slate-100 rounded-lg px-3 py-1.5 border border-slate-200">
              <span className="text-[10px] font-bold text-slate-400 uppercase">RPC</span>
              <input 
                type="text" 
                value={rpcUrl}
                onChange={(e) => setRpcUrl(e.target.value)}
                className="bg-transparent text-xs font-mono w-48 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button className="flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900">
            <Download size={16} />
            Export CSV
          </button>
          <div className="h-4 w-[1px] bg-slate-200" />
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
              <input type="checkbox" className="rounded border-slate-300" />
              Display amount only
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
              <input type="checkbox" className="rounded border-slate-300" />
              Use curves
            </label>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex overflow-hidden relative">
        {/* Graph Area */}
        <div className="flex-1 relative bg-slate-50">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-20">
              <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-medium text-slate-600">Scanning blocks on Polygon...</p>
              </div>
            </div>
          ) : error ? (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-20">
              <div className="bg-red-50 border border-red-200 p-6 rounded-xl max-w-md text-center">
                <h3 className="text-red-800 font-bold mb-2">Scan Error</h3>
                <p className="text-red-600 text-sm mb-4">{error}</p>
                <button 
                  onClick={fetchData}
                  className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-700 transition-colors"
                >
                  Retry Scan
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full h-full">
              <Graph 
                data={graphData} 
                width={window.innerWidth - 400} 
                height={window.innerHeight - 56} 
                onNodeClick={(id) => setUserAddress(id)}
              />
            </div>
          )}

          {/* Graph Controls */}
          <div className="absolute right-6 bottom-6 flex flex-col gap-2">
            <div className="flex flex-col bg-white rounded-lg shadow-lg border border-slate-200 overflow-hidden">
              <button className="p-2.5 hover:bg-slate-50 text-slate-600 transition-colors border-b border-slate-100"><HelpCircle size={18} /></button>
              <button className="p-2.5 hover:bg-slate-50 text-slate-600 transition-colors border-b border-slate-100"><ZoomIn size={18} /></button>
              <button className="p-2.5 hover:bg-slate-50 text-slate-600 transition-colors border-b border-slate-100"><ZoomOut size={18} /></button>
              <button className="p-2.5 hover:bg-slate-50 text-slate-600 transition-colors border-b border-slate-100"><Maximize size={18} /></button>
              <button className="p-2.5 hover:bg-slate-50 text-slate-600 transition-colors border-b border-slate-100"><Download size={18} /></button>
              <button className="p-2.5 hover:bg-slate-50 text-slate-600 transition-colors border-b border-slate-100"><Layers size={18} /></button>
              <button className="p-2.5 hover:bg-slate-50 text-slate-600 transition-colors"><Printer size={18} /></button>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <Sidebar 
          address={userAddress}
          senders={tableData.senders}
          recipients={tableData.recipients}
          onToggleSender={toggleSender}
          onToggleRecipient={toggleRecipient}
          onSearch={setUserAddress}
          tokenSymbol={tokenMetadata.symbol}
          startDate={startDate}
          endDate={endDate}
          onDateChange={(s, e) => { setStartDate(s); setEndDate(e); }}
        />
      </main>
    </div>
  );
}
