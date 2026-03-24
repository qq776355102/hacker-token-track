import React, { useState } from 'react';
import { Search, Filter, Calendar, ExternalLink, Copy, CheckCircle2, Download } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface TableRow {
  address: string;
  txn: number;
  amount: string;
  checked: boolean;
}

interface SidebarProps {
  address: string;
  senders: TableRow[];
  recipients: TableRow[];
  onToggleSender: (address: string) => void;
  onToggleRecipient: (address: string) => void;
  onSearch: (address: string) => void;
  onDownloadCSV: (type: 'senders' | 'recipients') => void;
  tokenSymbol: string;
  startDate: string;
  endDate: string;
  onDateChange: (start: string, end: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  address,
  senders,
  recipients,
  onToggleSender,
  onToggleRecipient,
  onSearch,
  onDownloadCSV,
  tokenSymbol,
  startDate,
  endDate,
  onDateChange,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 2000);
  };

  const formatAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-6)}`;

  return (
    <div className="w-[400px] h-full bg-white border-l border-slate-200 flex flex-col overflow-hidden">
      {/* Filters Section */}
      <div className="p-4 border-b border-slate-100 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Filter Txs</label>
            <select className="w-full text-xs border border-slate-200 rounded px-2 py-1.5 bg-slate-50">
              <option>All txs</option>
              <option>Inbound</option>
              <option>Outbound</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Filter Addresses</label>
            <select className="w-full text-xs border border-slate-200 rounded px-2 py-1.5 bg-slate-50">
              <option>All addresses</option>
              <option>Contracts</option>
              <option>EOAs</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Date Range (Beijing Time)</label>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => onDateChange(e.target.value, endDate)}
              className="flex-1 text-xs border border-slate-200 rounded px-2 py-1.5 bg-slate-50"
            />
            <span className="text-slate-400 text-xs">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onDateChange(startDate, e.target.value)}
              className="flex-1 text-xs border border-slate-200 rounded px-2 py-1.5 bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* Analysis Header */}
      <div className="p-4 bg-slate-50/50">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-800">Analysis</h3>
          <button className="text-[10px] font-medium text-red-500 border border-red-200 rounded px-2 py-0.5 hover:bg-red-50">
            Monitor
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono break-all">
          {formatAddress(address)}
          <button onClick={() => handleCopy(address)} className="hover:text-slate-800">
            {copied === address ? <CheckCircle2 size={12} className="text-green-500" /> : <Copy size={12} />}
          </button>
          <a href={`https://polygonscan.com/address/${address}`} target="_blank" rel="noreferrer" className="hover:text-slate-800">
            <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Search Section */}
      <div className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            placeholder="Search by address / label"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSearch(searchTerm)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      {/* Tables Section */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-6">
        {/* Senders Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Show Sender</h4>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => onDownloadCSV('senders')}
                className="text-[10px] text-blue-600 hover:underline flex items-center gap-1"
              >
                <Download size={10} /> CSV
              </button>
              <span className="text-[10px] font-medium text-slate-400">{senders.length} records</span>
            </div>
          </div>
          <table className="w-full text-[11px]">
            <thead className="text-slate-400 border-b border-slate-100">
              <tr>
                <th className="w-8 pb-2 text-left">
                  <input type="checkbox" className="rounded border-slate-300" />
                </th>
                <th className="pb-2 text-left font-medium">Sender</th>
                <th className="pb-2 text-right font-medium">Txn</th>
                <th className="pb-2 text-right font-medium">{tokenSymbol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {senders.map((s) => (
                <tr key={s.address} className="group hover:bg-slate-50/50">
                  <td className="py-2">
                    <input
                      type="checkbox"
                      checked={s.checked}
                      onChange={() => onToggleSender(s.address)}
                      className="rounded border-slate-300"
                    />
                  </td>
                  <td className="py-2 font-mono text-slate-600 flex items-center gap-1">
                    {formatAddress(s.address)}
                    <button onClick={() => handleCopy(s.address)} className="opacity-0 group-hover:opacity-100 transition-opacity">
                      {copied === s.address ? <CheckCircle2 size={10} className="text-green-500" /> : <Copy size={10} />}
                    </button>
                  </td>
                  <td className="py-2 text-right text-red-500 font-medium">{s.txn}</td>
                  <td className="py-2 text-right text-slate-700">{s.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Recipients Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Show Recipient</h4>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => onDownloadCSV('recipients')}
                className="text-[10px] text-blue-600 hover:underline flex items-center gap-1"
              >
                <Download size={10} /> CSV
              </button>
              <span className="text-[10px] font-medium text-slate-400">{recipients.length} records</span>
            </div>
          </div>
          <table className="w-full text-[11px]">
            <thead className="text-slate-400 border-b border-slate-100">
              <tr>
                <th className="w-8 pb-2 text-left">
                  <input type="checkbox" className="rounded border-slate-300" />
                </th>
                <th className="pb-2 text-left font-medium">Recipient</th>
                <th className="pb-2 text-right font-medium">Txn</th>
                <th className="pb-2 text-right font-medium">{tokenSymbol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {recipients.map((r) => (
                <tr key={r.address} className="group hover:bg-slate-50/50">
                  <td className="py-2">
                    <input
                      type="checkbox"
                      checked={r.checked}
                      onChange={() => onToggleRecipient(r.address)}
                      className="rounded border-slate-300"
                    />
                  </td>
                  <td className="py-2 font-mono text-slate-600 flex items-center gap-1">
                    {formatAddress(r.address)}
                    <button onClick={() => handleCopy(r.address)} className="opacity-0 group-hover:opacity-100 transition-opacity">
                      {copied === r.address ? <CheckCircle2 size={10} className="text-green-500" /> : <Copy size={10} />}
                    </button>
                  </td>
                  <td className="py-2 text-right text-red-500 font-medium">{r.txn}</td>
                  <td className="py-2 text-right text-slate-700">{r.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
