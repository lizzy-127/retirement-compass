import React, { useState, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  Sparkles,
  Terminal,
  Users,
  AlertTriangle,
  Globe,
  CheckCircle2,
  XCircle,
  Sliders,
  RefreshCw,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Activity,
  FileText,
  ArrowRight,
  Menu,
  X,
  Building2,
  Landmark,
  Info
} from 'lucide-react';
import { INITIAL_AUDIT_LOGS, INITIAL_CLIENTS } from './data/demoData';
import {
  USD_ZAR_RATE, REG28_LIMITS, formatZar, formatUsd, evaluateReg28,
  calculateLivingAnnuityProjection, calculateFixedTermGuarantee, getClientStatus, clampField,
} from './lib/finance';
import { fetchBrief } from './lib/brief';

// ============================================================================
// REUSABLE UI PRIMITIVES
// ============================================================================

function StatusBadge({ label, tone = 'emerald' }) {
  const styles = {
    emerald: 'bg-teal-50 text-[#0F766E] border-teal-200',
    amber: 'bg-amber-50 text-[#B45309] border-amber-200',
    crimson: 'bg-red-50 text-[#B91C1C] border-red-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border tracking-wide ${
        styles[tone] || styles.slate
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          tone === 'emerald'
            ? 'bg-[#0F766E]'
            : tone === 'amber'
            ? 'bg-[#B45309]'
            : tone === 'crimson'
            ? 'bg-[#B91C1C]'
            : 'bg-slate-500'
        }`}
      />
      {label}
    </span>
  );
}

/**
 * Responsive SVG Area/Line Chart for Living Annuity Real Capital Balance
 */
function LongevityChart({ schedule, initialCapital }) {
  if (!schedule || schedule.length === 0) return null;

  const width = 760;
  const height = 280;
  const pad = { top: 20, right: 24, bottom: 36, left: 78 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const pointsData = [
    { year: 0, balance: initialCapital },
    ...schedule.map((s) => ({ year: s.year, balance: s.closingBalance })),
  ];

  const maxYear = pointsData[pointsData.length - 1].year;
  const maxBalance = Math.max(initialCapital * 1.1, ...pointsData.map((d) => d.balance), 100000);

  const xScale = (yr) => pad.left + (yr / maxYear) * plotW;
  const yScale = (val) => pad.top + plotH - (val / maxBalance) * plotH;

  const linePath = pointsData
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(d.year).toFixed(1)} ${yScale(d.balance).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${xScale(maxYear).toFixed(1)} ${(pad.top + plotH).toFixed(
    1
  )} L ${xScale(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxBalance * t,
    y: yScale(maxBalance * t),
  }));

  const xStep = maxYear <= 15 ? 3 : 5;
  const xTicks = [];
  for (let yr = 0; yr <= maxYear; yr += xStep) {
    xTicks.push(yr);
  }
  if (xTicks[xTicks.length - 1] !== maxYear) xTicks.push(maxYear);

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label="Real Capital Balance Trajectory Chart"
      >
        <defs>
          <linearGradient id="compassAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E4E79" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1E4E79" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Y Labels */}
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={pad.left}
              y1={tick.y}
              x2={width - pad.right}
              y2={tick.y}
              stroke="#E2E8F0"
              strokeDasharray={idx === 0 ? '' : '3,3'}
            />
            <text
              x={pad.left - 10}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-slate-500 text-[11px] tabular-nums"
            >
              {tick.val >= 1000000
                ? `R ${(tick.val / 1000000).toFixed(1)}m`
                : `R ${Math.round(tick.val / 1000)}k`}
            </text>
          </g>
        ))}

        {/* X Axis Labels */}
        {xTicks.map((yr) => (
          <text
            key={yr}
            x={xScale(yr)}
            y={height - 10}
            textAnchor="middle"
            className="fill-slate-500 text-[11px] tabular-nums"
          >
            Yr {yr}
          </text>
        ))}

        {/* Area & Line */}
        <path d={areaPath} fill="url(#compassAreaGrad)" />
        <path d={linePath} fill="none" stroke="#1E4E79" strokeWidth="2.5" strokeLinejoin="round" />

        {/* Start & End Markers */}
        <circle
          cx={xScale(0)}
          cy={yScale(initialCapital)}
          r="4"
          fill="#0B1F3A"
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <circle
          cx={xScale(maxYear)}
          cy={yScale(pointsData[pointsData.length - 1].balance)}
          r="4.5"
          fill={pointsData[pointsData.length - 1].balance < initialCapital * 0.05 ? '#B91C1C' : '#0F766E'}
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [clients, setClients] = useState(INITIAL_CLIENTS);
  const [selectedClientId, setSelectedClientId] = useState(INITIAL_CLIENTS[0].id);
  const [activeTab, setActiveTab] = useState('overview');
  const [role, setRole] = useState('Senior Advisor'); // 'Senior Advisor' | 'Compliance Admin'
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sub-tab state for Retirement & Guarantees
  const [retirementSubTab, setRetirementSubTab] = useState('living-annuity');
  const [showSchedule, setShowSchedule] = useState(false);

  // AI Brief state
  const [aiBriefs, setAiBriefs] = useState({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [copiedBrief, setCopiedBrief] = useState(false);

  // API Inspector state
  const [apiEndpoint, setApiEndpoint] = useState('reg28'); // 'reg28' | 'living-annuity'
  const [healthLatency, setHealthLatency] = useState({
    api: 18,
    postgres: 9,
    fx: 42,
    gemini: 114,
  });

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || clients[0],
    [clients, selectedClientId]
  );

  // Helper to append an audit log entry
  const addAuditLog = useCallback((entry) => {
    const now = new Date();
    const ts = `${now.toLocaleString('sv-SE', { timeZone: 'Africa/Johannesburg' })} SAST`;

    setAuditLogs((prev) => [
      {
        id: `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        timestamp: ts,
        ...entry,
      },
      ...prev,
    ]);
  }, []);

  // Book-wide KPIs
  const bookKpis = useMemo(() => {
    const totalAum = clients.reduce((sum, c) => sum + c.aumZar, 0);
    const statuses = clients.map((c) => getClientStatus(c));
    const compliantCount = statuses.filter((s) => !s.isFlagged).length;
    const flaggedCount = statuses.filter((s) => s.isFlagged).length;

    // Offshore FX exposure: direct USD endowment + offshore allocation inside RA/LA
    const offshoreZar = clients.reduce((sum, c) => {
      const directOffshoreZar = c.offshoreUsdValue * USD_ZAR_RATE;
      const fundBase = c.raValueZar > 0 ? c.raValueZar : c.aumZar - directOffshoreZar;
      const offshorePct = (c.allocation.offshoreEquity + c.allocation.offshoreBonds) / 100;
      return sum + directOffshoreZar + fundBase * offshorePct;
    }, 0);

    const openAlerts = auditLogs.filter((l) => l.status === 'OPEN').length;

    return {
      totalAum,
      compliantCount,
      flaggedCount,
      offshoreZar,
      offshoreUsd: offshoreZar / USD_ZAR_RATE,
      openAlerts,
    };
  }, [clients, auditLogs]);

  // Update allocation slider for selected client
  const updateAllocation = (field, value) => {
    const numVal = Math.max(0, Math.min(100, Number(value) || 0));
    setClients((prev) =>
      prev.map((c) =>
        c.id === selectedClient.id
          ? { ...c, allocation: { ...c.allocation, [field]: numVal } }
          : c
      )
    );
  };

  // Auto-Rebalance to Reg 28 Compliant bounds
  const handleAutoRebalance = () => {
    const alloc = { ...selectedClient.allocation };

    // 1. Cap Alternatives <= 10%
    if (alloc.alternatives > REG28_LIMITS.alternatives) {
      alloc.alternatives = REG28_LIMITS.alternatives;
    }
    // 2. Cap Property <= 25%
    if (alloc.listedProperty > REG28_LIMITS.property) {
      alloc.listedProperty = REG28_LIMITS.property;
    }
    // 3. Cap Offshore (Offshore Equity + Offshore Bonds) <= 45%
    const currentOffshore = alloc.offshoreEquity + alloc.offshoreBonds;
    if (currentOffshore > REG28_LIMITS.offshore) {
      const excess = currentOffshore - REG28_LIMITS.offshore;
      const cutFromEq = Math.min(alloc.offshoreEquity, excess);
      alloc.offshoreEquity -= cutFromEq;
      const remainingExcess = excess - cutFromEq;
      if (remainingExcess > 0) {
        alloc.offshoreBonds = Math.max(0, alloc.offshoreBonds - remainingExcess);
      }
    }
    // 4. Cap Total Equities (Local + Offshore) <= 75%
    const currentEq = alloc.localEquity + alloc.offshoreEquity;
    if (currentEq > REG28_LIMITS.equities) {
      const excess = currentEq - REG28_LIMITS.equities;
      const cutFromLocal = Math.min(alloc.localEquity, excess);
      alloc.localEquity -= cutFromLocal;
      const remainingExcess = excess - cutFromLocal;
      if (remainingExcess > 0) {
        alloc.offshoreEquity = Math.max(0, alloc.offshoreEquity - remainingExcess);
      }
    }

    // 5. Normalize total to exactly 100% by adjusting Local Bonds
    const sumWithoutLocalBonds =
      alloc.localEquity +
      alloc.offshoreEquity +
      alloc.offshoreBonds +
      alloc.listedProperty +
      alloc.cash +
      alloc.alternatives;
    alloc.localBonds = Math.max(0, 100 - sumWithoutLocalBonds);

    // If still over 100 (edge case), trim cash
    const finalSum = sumWithoutLocalBonds + alloc.localBonds;
    if (finalSum > 100) {
      alloc.cash = Math.max(0, alloc.cash - (finalSum - 100));
    }

    setClients((prev) =>
      prev.map((c) => (c.id === selectedClient.id ? { ...c, allocation: alloc } : c))
    );

    addAuditLog({
      clientId: selectedClient.id,
      clientName: selectedClient.name,
      eventType: 'PORTFOLIO_REBALANCE',
      severity: 'INFO',
      message: `Auto-rebalanced RA allocation to Reg 28 compliance (Equities: ${
        alloc.localEquity + alloc.offshoreEquity
      }%, Offshore: ${alloc.offshoreEquity + alloc.offshoreBonds}%).`,
      actor: role,
      status: 'RESOLVED',
    });
  };

  // Update Living Annuity params
  const updateLivingAnnuity = (field, value) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === selectedClient.id
          ? {
              ...c,
              livingAnnuity: { ...c.livingAnnuity, [field]: clampField(field, value) },
            }
          : c
      )
    );
  };

  // Update Fixed-Term Guarantee params
  const updateFixedTerm = (field, value) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === selectedClient.id
          ? {
              ...c,
              fixedTerm: { ...c.fixedTerm, [field]: clampField(field, value) },
            }
          : c
      )
    );
  };

  // Generate AI Brief via Gemini API
  const handleGenerateBrief = async () => {
    setAiLoading(true);
    setAiError('');
    const reg28 = evaluateReg28(selectedClient.allocation);
    const laProj = calculateLivingAnnuityProjection(selectedClient.livingAnnuity);
    const ftProj = calculateFixedTermGuarantee(selectedClient.fixedTerm);

    const prompt = `Generate a Glacier by Sanlam-style Intermediary Client Review Brief for the following live client portfolio:
Client reference: ${selectedClient.id} (Age ${selectedClient.age})
Product: ${selectedClient.productType}
Total AUM: ${formatZar(selectedClient.aumZar)}
USD/ZAR Reference Rate: R${USD_ZAR_RATE}/USD
Direct Offshore USD Endowment: ${formatUsd(selectedClient.offshoreUsdValue)}

Regulation 28 Applicable: ${selectedClient.reg28Applicable ? 'Yes' : 'No (Living Annuity Exempt)'}
Current Asset Allocation:
- Local Equity: ${selectedClient.allocation.localEquity}%
- Offshore Equity: ${selectedClient.allocation.offshoreEquity}%
- Offshore Bonds: ${selectedClient.allocation.offshoreBonds}%
- Local Bonds: ${selectedClient.allocation.localBonds}%
- Listed Property: ${selectedClient.allocation.listedProperty}%
- Cash: ${selectedClient.allocation.cash}%
- Alternatives: ${selectedClient.allocation.alternatives}%
Computed Reg 28 Metrics: Total Equities = ${reg28.totalEquities}% (Cap 75%), Total Offshore = ${reg28.totalOffshore}% (Cap 45%), Compliant = ${reg28.isCompliant}.

Living Annuity Parameters:
- Capital: ${formatZar(selectedClient.livingAnnuity.capitalZar)}
- Annual Drawdown Rate: ${selectedClient.livingAnnuity.drawdownRate}% (SA statutory range 2.5% - 17.5%, ASISA sustainable guideline 4% - 5%)
- Nominal Return: ${selectedClient.livingAnnuity.nominalReturn}%, Inflation: ${selectedClient.livingAnnuity.inflation}%, EAC Fees: ${selectedClient.livingAnnuity.eacFees}%
- Horizon: ${selectedClient.livingAnnuity.horizon} years
- Year 1 Monthly Income: ${formatZar(laProj.year1Monthly)}
- Sustainability Verdict: ${laProj.sustainability}
- Capital Depletion Year: ${laProj.depletionYear ? `Year ${laProj.depletionYear}` : 'Preserved through horizon'}

Fixed-Term Guarantee Context:
- Principal: ${formatZar(selectedClient.fixedTerm.principalZar)}, Term: ${selectedClient.fixedTerm.termYears} yrs, Guaranteed Rate: ${selectedClient.fixedTerm.guaranteedRate}%, Projected Maturity: ${formatZar(ftProj.maturityValue)}.`;

    try {
      const briefText = await fetchBrief(prompt);
      setAiBriefs((prev) => ({ ...prev, [selectedClient.id]: briefText }));
      addAuditLog({
        clientId: selectedClient.id,
        clientName: selectedClient.name,
        eventType: 'AI_BRIEF_GENERATED',
        severity: 'INFO',
        message: `Generated AI Intermediary Review Brief via the AI brief service.`,
        actor: role,
        status: 'RESOLVED',
      });
    } catch (err) {
      setAiError(
        'Unable to reach the Gemini AI Gateway right now. Please try again in a moment.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyBrief = async () => {
    const text = aiBriefs[selectedClient.id];
    if (!text) return;

    let copied = false;

    // Try modern Clipboard API first, catching Permissions Policy rejections
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        // Fall through to legacy execCommand fallback for sandboxed iframes
      }
    }

    // Fallback copy method when Clipboard API is blocked by Permissions Policy
    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    }
  };

  const handleApproveResolution = (logId) => {
    setAuditLogs((prev) =>
      prev.map((log) =>
        log.id === logId
          ? { ...log, status: 'RESOLVED', actor: `${log.actor} (Approved by Compliance Admin)` }
          : log
      )
    );
  };

  // SIMULATED: demo-only latency values, not real measurements.
  const handlePingHealth = () => {
    setHealthLatency({
      api: Math.floor(12 + Math.random() * 14),
      postgres: Math.floor(6 + Math.random() * 8),
      fx: Math.floor(32 + Math.random() * 25),
      gemini: Math.floor(95 + Math.random() * 45),
    });
  };

  // Derived calculations for selected client
  const reg28Eval = useMemo(() => evaluateReg28(selectedClient.allocation), [selectedClient]);
  const laProjection = useMemo(
    () => calculateLivingAnnuityProjection(selectedClient.livingAnnuity),
    [selectedClient]
  );
  const ftProjection = useMemo(
    () => calculateFixedTermGuarantee(selectedClient.fixedTerm),
    [selectedClient]
  );

  // Live API Inspector JSON payloads
  const apiInspectorData = useMemo(() => {
    if (apiEndpoint === 'reg28') {
      return {
        method: 'POST',
        path: '/api/v1/compliance/reg28-validate',
        request: {
          clientId: selectedClient.id,
          productType: selectedClient.productType,
          reg28Applicable: selectedClient.reg28Applicable,
          allocationPercentages: selectedClient.allocation,
        },
        response: {
          status: reg28Eval.isCompliant ? 200 : 422,
          isCompliant: selectedClient.reg28Applicable ? reg28Eval.isCompliant : true,
          exemptionNote: selectedClient.reg28Applicable
            ? null
            : 'Living Annuities are exempt from Pension Funds Act Reg 28.',
          metrics: {
            totalAllocationPct: reg28Eval.totalAllocation,
            totalEquitiesPct: reg28Eval.totalEquities,
            totalOffshorePct: reg28Eval.totalOffshore,
          },
          breaches: reg28Eval.rules
            .filter((r) => r.breached)
            .map((r) => ({
              rule: r.regulation,
              category: r.label,
              actualPct: r.current,
              statutoryCapPct: r.limit,
            })),
        },
      };
    }
    return {
      method: 'POST',
      path: '/api/v1/projections/living-annuity',
      request: {
        clientId: selectedClient.id,
        principalZar: selectedClient.livingAnnuity.capitalZar,
        annualDrawdownRate: Number((selectedClient.livingAnnuity.drawdownRate / 100).toFixed(4)),
        nominalReturnRate: Number((selectedClient.livingAnnuity.nominalReturn / 100).toFixed(4)),
        inflationRate: Number((selectedClient.livingAnnuity.inflation / 100).toFixed(4)),
        eacFeeRate: Number((selectedClient.livingAnnuity.eacFees / 100).toFixed(4)),
        horizonYears: selectedClient.livingAnnuity.horizon,
      },
      response: {
        status: 200,
        currency: 'ZAR',
        netRealReturnPct: Number(laProjection.realReturnPct.toFixed(2)),
        year1MonthlyIncomeZar: Math.round(laProjection.year1Monthly),
        sustainabilityVerdict: laProjection.sustainability,
        depletionYear: laProjection.depletionYear,
        endingRealBalanceZar: Math.round(laProjection.endingBalance),
      },
    };
  }, [apiEndpoint, selectedClient, reg28Eval, laProjection]);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'reg28', label: 'Reg 28 Engine', icon: ShieldCheck },
    { id: 'retirement', label: 'Retirement & Guarantees', icon: TrendingUp },
    { id: 'ai-brief', label: 'AI Client Brief', icon: Sparkles },
    { id: 'audit', label: 'Audit & API', icon: Terminal },
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex font-sans antialiased">
      {/* ====================================================================
          LEFT SIDEBAR (Deep Cape Navy #0B1F3A)
      ==================================================================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0B1F3A] text-slate-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#1E4E79] border border-white/20 flex items-center justify-center font-bold text-white text-sm tracking-tight">
              RC
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-white leading-tight">
                Retirement Compass
              </div>
              <div className="text-[11px] text-slate-400 tracking-wide">
                Intermediary Workbench
              </div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Workbench Modules
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#1E4E79] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Institutional Context */}
        <div className="p-4 border-t border-white/10 bg-black/15">
          <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
            <Landmark className="w-3.5 h-3.5 text-teal-400" />
            <span>Demo · not financial advice</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            Independent demo inspired by Glacier by Sanlam · fictional data
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ====================================================================
          MAIN CONTENT AREA
      ==================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP HEADER BAR */}
        <header className="sticky top-0 z-20 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Active Client Selector */}
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-xs font-medium text-slate-500 uppercase tracking-wider">
                Active Client:
              </span>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="bg-[#F8F9FA] border border-[#E2E8F0] text-slate-900 text-sm font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#1E4E79]/30 focus:border-[#1E4E79] truncate max-w-[200px] sm:max-w-[280px]"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.productType.split(' ')[0]})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Controls: FX Badge + RBAC Role Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E2E8F0] text-xs font-medium text-slate-700 tabular-nums">
              <Globe className="w-3.5 h-3.5 text-[#1E4E79]" />
              <span>USD/ZAR:</span>
              <span className="font-semibold text-slate-900">R{USD_ZAR_RATE.toFixed(2)}</span>
            </div>

            {/* RBAC Role Switcher */}
            <div className="flex items-center bg-[#F8F9FA] border border-[#E2E8F0] rounded-lg p-0.5">
              {['Senior Advisor', 'Compliance Admin'].map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    role === r
                      ? 'bg-[#0B1F3A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r === 'Senior Advisor' ? 'Advisor' : 'Compliance Admin'}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* ================================================================
              TAB 1: OVERVIEW (Book of Business & Client Summary)
          ================================================================ */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] tracking-tight">
                    Intermediary Book of Business
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Real-time AUM, Regulation 28 compliance monitoring, and retirement income oversight.
                  </p>
                </div>
                <div className="text-xs font-medium text-slate-500 bg-white border border-[#E2E8F0] px-3 py-1.5 rounded-lg self-start sm:self-auto">
                  Role Context: <span className="font-semibold text-[#0B1F3A]">{role}</span>
                </div>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
                    <span>Total Book AUM</span>
                    <Building2 className="w-4 h-4 text-[#1E4E79]" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#0B1F3A] tabular-nums">
                    {formatZar(bookKpis.totalAum)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Across {clients.length} active client portfolios
                  </div>
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
                    <span>Portfolio Health</span>
                    <Users className="w-4 h-4 text-[#0F766E]" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                    <span className="text-2xl font-bold text-[#0F766E]">
                      {bookKpis.compliantCount} Compliant
                    </span>
                    <span className="text-sm font-semibold text-[#B91C1C]">
                      / {bookKpis.flaggedCount} Flagged
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Evaluated against Reg 28 & ASISA rules
                  </div>
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
                    <span>Offshore FX Exposure</span>
                    <Globe className="w-4 h-4 text-[#1E4E79]" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#0B1F3A] tabular-nums">
                    {formatZar(bookKpis.offshoreZar)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 tabular-nums">
                    ≈ {formatUsd(bookKpis.offshoreUsd)} @ R{USD_ZAR_RATE}/USD
                  </div>
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
                    <span>Active Statutory Alerts</span>
                    <AlertTriangle
                      className={`w-4 h-4 ${
                        bookKpis.openAlerts > 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                      }`}
                    />
                  </div>
                  <div
                    className={`mt-2 text-2xl font-bold tabular-nums ${
                      bookKpis.openAlerts > 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                    }`}
                  >
                    {bookKpis.openAlerts} Open
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Tracked in Compliance Audit Log
                  </div>
                </div>
              </div>

              {/* Client Portfolio Table */}
              <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#0B1F3A]">
                    Client Portfolios & Statutory Status
                  </h2>
                  <span className="text-xs text-slate-500">
                    Select a client to inspect or model
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-5">Client</th>
                        <th className="py-3 px-5">Product Solution</th>
                        <th className="py-3 px-5 text-right">AUM (ZAR)</th>
                        <th className="py-3 px-5">Status</th>
                        <th className="py-3 px-5 text-right">Quick Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] text-sm">
                      {clients.map((client) => {
                        const status = getClientStatus(client);
                        const isSelected = client.id === selectedClientId;
                        return (
                          <tr
                            key={client.id}
                            className={`transition-colors ${
                              isSelected ? 'bg-slate-50/90' : 'hover:bg-slate-50/50'
                            }`}
                          >
                            <td className="py-4 px-5">
                              <div className="font-semibold text-[#0B1F3A]">{client.name}</div>
                              <div className="text-xs text-slate-500">
                                Age {client.age} · ID {client.idNumber}
                              </div>
                            </td>
                            <td className="py-4 px-5 text-slate-700 font-medium">
                              {client.productType}
                            </td>
                            <td className="py-4 px-5 text-right font-semibold text-[#0B1F3A] tabular-nums">
                              {formatZar(client.aumZar)}
                            </td>
                            <td className="py-4 px-5">
                              <StatusBadge label={status.label} tone={status.tone} />
                            </td>
                            <td className="py-4 px-5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setSelectedClientId(client.id);
                                    setActiveTab('reg28');
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[#E2E8F0] bg-white text-slate-700 hover:border-[#1E4E79] hover:text-[#1E4E79] transition-colors"
                                >
                                  Inspect
                                </button>
                                <button
                                  onClick={() => {
                                    setSelectedClientId(client.id);
                                    setActiveTab('retirement');
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[#E2E8F0] bg-white text-slate-700 hover:border-[#1E4E79] hover:text-[#1E4E79] transition-colors"
                                >
                                  Model
                                </button>
                                <button
                                  onClick={() => {
                                    setSelectedClientId(client.id);
                                    setActiveTab('ai-brief');
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-[#1E4E79] text-white hover:bg-[#0B1F3A] transition-colors"
                                >
                                  AI Brief
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB 2: REG 28 COMPLIANCE ENGINE
          ================================================================ */}
          {activeTab === 'reg28' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] tracking-tight">
                    Regulation 28 Compliance Engine
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Pension Funds Act statutory asset-class limits for{' '}
                    <span className="font-semibold text-slate-800">{selectedClient.name}</span>.
                  </p>
                </div>

                <button
                  onClick={handleAutoRebalance}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E4E79] text-white text-sm font-semibold hover:bg-[#0B1F3A] transition-colors shadow-xs"
                >
                  <RefreshCw className="w-4 h-4" />
                  Auto-Rebalance to Compliant
                </button>
              </div>

              {/* Exemption Notice for Living Annuity */}
              {!selectedClient.reg28Applicable && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                  <Info className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-900">
                    <span className="font-semibold">Living Annuity Exemption:</span>{' '}
                    {selectedClient.name} holds a Living Annuity, which is legally exempt from
                    Regulation 28 limits in South Africa. You may still use this engine to test
                    prudent institutional asset-class diversification.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Asset Allocation Sliders */}
                <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-5">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#1E4E79]" />
                      <h2 className="text-sm font-semibold text-[#0B1F3A]">
                        Asset Allocation Controls
                      </h2>
                    </div>
                    <div
                      className={`text-xs font-bold px-2.5 py-1 rounded-md tabular-nums ${
                        reg28Eval.isBalanced
                          ? 'bg-teal-50 text-[#0F766E] border border-teal-200'
                          : 'bg-red-50 text-[#B91C1C] border border-red-200'
                      }`}
                    >
                      Total: {reg28Eval.totalAllocation}%{' '}
                      {!reg28Eval.isBalanced && '(Must equal 100%)'}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {[
                      { key: 'localEquity', label: 'Local Equity (JSE)' },
                      { key: 'offshoreEquity', label: 'Offshore Equity (Global)' },
                      { key: 'offshoreBonds', label: 'Offshore Bonds & Cash' },
                      { key: 'localBonds', label: 'Local Bonds (SA Gov / Corp)' },
                      { key: 'listedProperty', label: 'Listed Property (REITs)' },
                      { key: 'cash', label: 'SA Money Market / Cash' },
                      { key: 'alternatives', label: 'Alternatives (Hedge / PE)' },
                    ].map((item) => (
                      <div key={item.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <label className="font-medium text-slate-700">{item.label}</label>
                          <span className="font-semibold text-[#0B1F3A] tabular-nums">
                            {selectedClient.allocation[item.key]}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={selectedClient.allocation[item.key]}
                          onChange={(e) => updateAllocation(item.key, e.target.value)}
                          className="w-full accent-[#1E4E79] cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Column: Statutory Limit Cards */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-sm font-semibold text-[#0B1F3A]">
                        Statutory Rule Validation
                      </h2>
                      <StatusBadge
                        label={reg28Eval.isCompliant ? 'COMPLIANT' : 'BREACH DETECTED'}
                        tone={reg28Eval.isCompliant ? 'emerald' : 'crimson'}
                      />
                    </div>

                    <div className="space-y-4">
                      {reg28Eval.rules.map((rule) => {
                        const pctOfCap = Math.min(100, (rule.current / rule.limit) * 100);
                        return (
                          <div
                            key={rule.key}
                            className={`p-3.5 rounded-lg border ${
                              rule.breached
                                ? 'bg-red-50/60 border-red-200'
                                : 'bg-[#F8F9FA] border-[#E2E8F0]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="font-semibold text-slate-800">{rule.label}</span>
                              <span className="text-slate-500">{rule.regulation}</span>
                            </div>
                            <div className="flex items-center justify-between text-sm mb-2 tabular-nums">
                              <span
                                className={`font-bold ${
                                  rule.breached ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                                }`}
                              >
                                {rule.current}%
                              </span>
                              <span className="text-xs text-slate-500">
                                Statutory Cap: ≤ {rule.limit}%
                              </span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-200 ${
                                  rule.breached ? 'bg-[#B91C1C]' : 'bg-[#0F766E]'
                                }`}
                                style={{ width: `${pctOfCap}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB 3: RETIREMENT & GUARANTEES MODELER
          ================================================================ */}
          {activeTab === 'retirement' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] tracking-tight">
                    Retirement Income & Guarantee Modeler
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Model Living Annuity longevity and Fixed-Term Guarantee maturity for{' '}
                    <span className="font-semibold text-slate-800">{selectedClient.name}</span>.
                  </p>
                </div>

                {/* Sub-tab Switcher */}
                <div className="inline-flex bg-white border border-[#E2E8F0] rounded-lg p-1 self-start">
                  <button
                    onClick={() => setRetirementSubTab('living-annuity')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      retirementSubTab === 'living-annuity'
                        ? 'bg-[#1E4E79] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Living Annuity Longevity
                  </button>
                  <button
                    onClick={() => setRetirementSubTab('fixed-term')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      retirementSubTab === 'fixed-term'
                        ? 'bg-[#1E4E79] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Fixed-Term Guarantee
                  </button>
                </div>
              </div>

              {/* SUB-TAB A: LIVING ANNUITY LONGEVITY MODELER */}
              {retirementSubTab === 'living-annuity' && (
                <div className="space-y-6">
                  {/* Top Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                      <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Year 1 Monthly Income
                      </div>
                      <div className="mt-2 text-2xl font-bold text-[#0B1F3A] tabular-nums">
                        {formatZar(laProjection.year1Monthly)}
                      </div>
                      <div className="mt-1 text-xs text-slate-500 tabular-nums">
                        At {selectedClient.livingAnnuity.drawdownRate}% p.a. drawdown
                      </div>
                    </div>

                    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                      <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                        ASISA Sustainability Verdict
                      </div>
                      <div className="mt-2">
                        <StatusBadge
                          label={laProjection.sustainability}
                          tone={
                            laProjection.sustainability === 'SUSTAINABLE'
                              ? 'emerald'
                              : laProjection.sustainability === 'CAUTION'
                              ? 'amber'
                              : 'crimson'
                          }
                        />
                      </div>
                      <div className="mt-2 text-xs text-slate-500">
                        ASISA guideline: 4.0% – 5.0% p.a.
                      </div>
                    </div>

                    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                      <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                        {laProjection.depletionYear
                          ? 'Capital Depletion Horizon'
                          : `Year ${selectedClient.livingAnnuity.horizon} Real Balance`}
                      </div>
                      <div
                        className={`mt-2 text-2xl font-bold tabular-nums ${
                          laProjection.depletionYear ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                        }`}
                      >
                        {laProjection.depletionYear
                          ? `Year ${laProjection.depletionYear} (Age ${
                              selectedClient.age + laProjection.depletionYear
                            })`
                          : formatZar(laProjection.endingBalance)}
                      </div>
                      <div className="mt-1 text-xs text-slate-500 tabular-nums">
                        Net Real Return: {laProjection.realReturnPct.toFixed(2)}% p.a.
                      </div>
                    </div>
                  </div>

                  {/* Controls + Chart */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
                      <h2 className="text-sm font-semibold text-[#0B1F3A] border-b border-[#E2E8F0] pb-2.5">
                        Model Assumptions (SA Statutory Bounds)
                      </h2>

                      {[
                        {
                          key: 'capitalZar',
                          label: 'Starting Capital (ZAR)',
                          min: 1000000,
                          max: 25000000,
                          step: 100000,
                          display: formatZar(selectedClient.livingAnnuity.capitalZar),
                        },
                        {
                          key: 'drawdownRate',
                          label: 'Annual Drawdown Rate (2.5% – 17.5%)',
                          min: 2.5,
                          max: 17.5,
                          step: 0.25,
                          display: `${selectedClient.livingAnnuity.drawdownRate.toFixed(2)}%`,
                        },
                        {
                          key: 'nominalReturn',
                          label: 'Expected Nominal Return',
                          min: 4,
                          max: 15,
                          step: 0.25,
                          display: `${selectedClient.livingAnnuity.nominalReturn.toFixed(2)}%`,
                        },
                        {
                          key: 'inflation',
                          label: 'CPI Inflation Assumption',
                          min: 3,
                          max: 9,
                          step: 0.25,
                          display: `${selectedClient.livingAnnuity.inflation.toFixed(2)}%`,
                        },
                        {
                          key: 'eacFees',
                          label: 'Effective Annual Cost (EAC)',
                          min: 0.5,
                          max: 3.0,
                          step: 0.05,
                          display: `${selectedClient.livingAnnuity.eacFees.toFixed(2)}%`,
                        },
                        {
                          key: 'horizon',
                          label: 'Projection Horizon (Years)',
                          min: 10,
                          max: 35,
                          step: 1,
                          display: `${selectedClient.livingAnnuity.horizon} Years`,
                        },
                      ].map((ctrl) => (
                        <div key={ctrl.key} className="space-y-1">
                          <div className="flex justify-between text-xs font-medium">
                            <span className="text-slate-600">{ctrl.label}</span>
                            <span className="font-bold text-[#0B1F3A] tabular-nums">
                              {ctrl.display}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={ctrl.min}
                            max={ctrl.max}
                            step={ctrl.step}
                            value={selectedClient.livingAnnuity[ctrl.key]}
                            onChange={(e) => updateLivingAnnuity(ctrl.key, e.target.value)}
                            className="w-full accent-[#1E4E79] cursor-pointer"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between">
                      <div className="mb-3">
                        <h2 className="text-sm font-semibold text-[#0B1F3A]">
                          Real Capital Balance Trajectory (Today&apos;s Purchasing Power)
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Adjusted for {selectedClient.livingAnnuity.inflation}% CPI inflation and{' '}
                          {selectedClient.livingAnnuity.eacFees}% EAC fees.
                        </p>
                      </div>
                      <LongevityChart
                        schedule={laProjection.schedule}
                        initialCapital={selectedClient.livingAnnuity.capitalZar}
                      />
                    </div>
                  </div>

                  {/* Collapsible Year-by-Year Schedule */}
                  <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
                    <button
                      onClick={() => setShowSchedule((s) => !s)}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-sm font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors"
                    >
                      <span>Year-by-Year Real Cashflow Schedule</span>
                      {showSchedule ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </button>
                    {showSchedule && (
                      <div className="overflow-x-auto border-t border-[#E2E8F0] max-h-80">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-[#F8F9FA] sticky top-0 border-b border-[#E2E8F0] text-slate-500 uppercase">
                            <tr>
                              <th className="py-2.5 px-4">Year</th>
                              <th className="py-2.5 px-4 text-right">Opening Balance</th>
                              <th className="py-2.5 px-4 text-right">Real Annual Income</th>
                              <th className="py-2.5 px-4 text-right">Real Monthly Income</th>
                              <th className="py-2.5 px-4 text-right">Closing Real Balance</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0] tabular-nums">
                            {laProjection.schedule.map((row) => (
                              <tr key={row.year} className="hover:bg-slate-50">
                                <td className="py-2 px-4 font-semibold text-slate-700">
                                  Year {row.year} (Age {selectedClient.age + row.year})
                                </td>
                                <td className="py-2 px-4 text-right text-slate-600">
                                  {formatZar(row.openingBalance)}
                                </td>
                                <td className="py-2 px-4 text-right font-medium text-[#1E4E79]">
                                  {formatZar(row.annualIncome)}
                                </td>
                                <td className="py-2 px-4 text-right text-slate-600">
                                  {formatZar(row.monthlyIncome)}
                                </td>
                                <td className="py-2 px-4 text-right font-semibold text-[#0B1F3A]">
                                  {formatZar(row.closingBalance)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SUB-TAB B: FIXED-TERM GUARANTEE CALCULATOR */}
              {retirementSubTab === 'fixed-term' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
                    <h2 className="text-sm font-semibold text-[#0B1F3A] border-b border-[#E2E8F0] pb-2.5">
                      Fixed-Term Guarantee Parameters
                    </h2>
                    {[
                      {
                        key: 'principalZar',
                        label: 'Invested Principal (ZAR)',
                        min: 250000,
                        max: 15000000,
                        step: 100000,
                        display: formatZar(selectedClient.fixedTerm.principalZar),
                      },
                      {
                        key: 'termYears',
                        label: 'Investment Term (Years)',
                        min: 3,
                        max: 10,
                        step: 1,
                        display: `${selectedClient.fixedTerm.termYears} Years`,
                      },
                      {
                        key: 'guaranteedRate',
                        label: 'Fixed Guaranteed Annual Rate',
                        min: 5.0,
                        max: 13.0,
                        step: 0.25,
                        display: `${selectedClient.fixedTerm.guaranteedRate.toFixed(2)}% p.a.`,
                      },
                      {
                        key: 'capitalFloor',
                        label: 'Guaranteed Capital Floor',
                        min: 80,
                        max: 100,
                        step: 5,
                        display: `${selectedClient.fixedTerm.capitalFloor}%`,
                      },
                    ].map((ctrl) => (
                      <div key={ctrl.key} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-slate-600">{ctrl.label}</span>
                          <span className="font-bold text-[#0B1F3A] tabular-nums">
                            {ctrl.display}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          step={ctrl.step}
                          value={selectedClient.fixedTerm[ctrl.key]}
                          onChange={(e) => updateFixedTerm(ctrl.key, e.target.value)}
                          className="w-full accent-[#1E4E79] cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                        <div className="text-xs text-slate-500 font-medium">Maturity Value</div>
                        <div className="mt-1 text-xl font-bold text-[#0B1F3A] tabular-nums">
                          {formatZar(ftProjection.maturityValue)}
                        </div>
                      </div>
                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                        <div className="text-xs text-slate-500 font-medium">
                          Total Guaranteed Growth
                        </div>
                        <div className="mt-1 text-xl font-bold text-[#0F766E] tabular-nums">
                          +{formatZar(ftProjection.totalGrowth)}
                        </div>
                      </div>
                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
                        <div className="text-xs text-slate-500 font-medium">Capital Floor</div>
                        <div className="mt-1 text-xl font-bold text-[#1E4E79] tabular-nums">
                          {formatZar(ftProjection.guaranteedFloorZar)}
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
                      <div className="px-5 py-3 border-b border-[#E2E8F0] text-sm font-semibold text-[#0B1F3A]">
                        Year-by-Year Compounding Schedule
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs tabular-nums">
                          <thead className="bg-[#F8F9FA] border-b border-[#E2E8F0] text-slate-500 uppercase">
                            <tr>
                              <th className="py-2.5 px-4">Year</th>
                              <th className="py-2.5 px-4 text-right">Opening Value</th>
                              <th className="py-2.5 px-4 text-right">Guaranteed Interest</th>
                              <th className="py-2.5 px-4 text-right">Closing Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {ftProjection.schedule.map((row) => (
                              <tr key={row.year}>
                                <td className="py-2.5 px-4 font-semibold text-slate-700">
                                  Year {row.year}
                                </td>
                                <td className="py-2.5 px-4 text-right text-slate-600">
                                  {formatZar(row.opening)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-medium text-[#0F766E]">
                                  +{formatZar(row.interest)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-semibold text-[#0B1F3A]">
                                  {formatZar(row.closing)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================
              TAB 4: AI CLIENT REVIEW BRIEF (Live Gemini API)
          ================================================================ */}
          {activeTab === 'ai-brief' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] tracking-tight">
                    AI Intermediary Review Brief
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Generate an executive client review summary powered by Gemini using live
                    portfolio telemetry.
                  </p>
                </div>

                <button
                  onClick={handleGenerateBrief}
                  disabled={aiLoading}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E4E79] text-white text-sm font-semibold hover:bg-[#0B1F3A] disabled:opacity-60 transition-colors shadow-xs"
                >
                  {aiLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Analyzing Portfolio...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate Intermediary Review Brief
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Live Client Context Card */}
                <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <h2 className="text-sm font-semibold text-[#0B1F3A]">Live Context Payload</h2>
                    <StatusBadge
                      label={getClientStatus(selectedClient).label}
                      tone={getClientStatus(selectedClient).tone}
                    />
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Client</span>
                      <span className="font-semibold text-slate-900">
                        {selectedClient.name} (Age {selectedClient.age})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Product</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {selectedClient.productType}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total AUM</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatZar(selectedClient.aumZar)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Equities</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {reg28Eval.totalEquities}% (Cap 75%)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Offshore</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {reg28Eval.totalOffshore}% (Cap 45%)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">LA Drawdown</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {selectedClient.livingAnnuity.drawdownRate}% p.a.
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 bg-[#F8F9FA] p-3 rounded-lg border border-[#E2E8F0]">
                    Any adjustments made in the <strong>Reg 28 Engine</strong> or{' '}
                    <strong>Retirement Modeler</strong> are immediately reflected in the AI prompt.
                  </p>
                </div>

                {/* Generated Brief Output */}
                <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 mb-4">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#1E4E79]" />
                      <h2 className="text-sm font-semibold text-[#0B1F3A]">
                        Executive Advisory Brief
                      </h2>
                    </div>
                    {aiBriefs[selectedClient.id] && (
                      <button
                        onClick={handleCopyBrief}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E2E8F0] text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        {copiedBrief ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy to Clipboard
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {aiError && (
                    <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                      {aiError}
                    </div>
                  )}

                  {aiBriefs[selectedClient.id] ? (
                    <div className="prose prose-sm max-w-none text-slate-800 whitespace-pre-wrap leading-relaxed text-sm">
                      {aiBriefs[selectedClient.id]}
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
                      <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                        <Sparkles className="w-5 h-5 text-[#1E4E79]" />
                      </div>
                      <p className="text-sm font-semibold text-[#0B1F3A]">
                        No brief generated for {selectedClient.name} yet
                      </p>
                      <p className="text-xs text-slate-500 mt-1 max-w-md">
                        Click &ldquo;Generate Intermediary Review Brief&rdquo; to synthesize
                        compliance findings, longevity risk, and client talking points.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB 5: AUDIT LOG & ASP.NET CORE API INSPECTOR
          ================================================================ */}
          {activeTab === 'audit' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] tracking-tight">
                    Audit Log & Backend API Inspector
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    System health telemetry, RBAC compliance approvals, and live ASP.NET Core 8
                    JSON payloads.
                  </p>
                </div>
                <button
                  onClick={handlePingHealth}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-slate-700 hover:border-[#1E4E79] hover:text-[#1E4E79] transition-colors self-start"
                >
                  <Activity className="w-3.5 h-3.5" />
                  Ping /health
                </button>
              </div>

              {/* System Health Telemetry */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { name: 'ASP.NET Core 8 API', latency: `${healthLatency.api}ms`, status: 'Healthy' },
                  { name: 'PostgreSQL 16 DB', latency: `${healthLatency.postgres}ms`, status: 'Healthy' },
                  { name: 'FX Rate Service (ZAR)', latency: `${healthLatency.fx}ms`, status: 'Healthy' },
                  { name: 'Gemini AI Gateway', latency: `${healthLatency.gemini}ms`, status: 'Healthy' },
                ].map((svc) => (
                  <div
                    key={svc.name}
                    className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#0B1F3A]">{svc.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        Latency: {svc.latency}
                      </div>
                    </div>
                    <StatusBadge label={svc.status} tone="emerald" />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Audit Log */}
                <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#0B1F3A]">
                      Compliance & Action Audit Trail
                    </h2>
                    {role !== 'Compliance Admin' && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Lock className="w-3 h-3" /> Switch to Compliance Admin to approve
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-[#E2E8F0] max-h-[420px] overflow-y-auto">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#0B1F3A]">{log.clientName}</span>
                            <StatusBadge
                              label={log.status}
                              tone={log.status === 'RESOLVED' ? 'emerald' : 'crimson'}
                            />
                          </div>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {log.timestamp}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{log.message}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-slate-500">
                            {log.id} · Actor: {log.actor}
                          </span>
                          {role === 'Compliance Admin' && log.status === 'OPEN' && (
                            <button
                              onClick={() => handleApproveResolution(log.id)}
                              className="px-2.5 py-1 rounded-md bg-[#0F766E] text-white text-[11px] font-semibold hover:bg-teal-800 transition-colors"
                            >
                              Approve Resolution
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live JSON API Inspector */}
                <div className="lg:col-span-5 bg-[#0B1F3A] text-slate-100 rounded-xl overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-teal-400" />
                      <span className="text-xs font-semibold">Swagger / API Inspector</span>
                    </div>
                    <div className="flex bg-white/10 rounded-md p-0.5 text-[11px]">
                      <button
                        onClick={() => setApiEndpoint('reg28')}
                        className={`px-2 py-0.5 rounded ${
                          apiEndpoint === 'reg28' ? 'bg-[#1E4E79] text-white' : 'text-slate-300'
                        }`}
                      >
                        Reg 28
                      </button>
                      <button
                        onClick={() => setApiEndpoint('living-annuity')}
                        className={`px-2 py-0.5 rounded ${
                          apiEndpoint === 'living-annuity'
                            ? 'bg-[#1E4E79] text-white'
                            : 'text-slate-300'
                        }`}
                      >
                        Living Annuity
                      </button>
                    </div>
                  </div>

                  <div className="p-4 space-y-3 text-xs font-mono overflow-x-auto flex-1">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 font-bold">
                        {apiInspectorData.method}
                      </span>
                      <span className="text-slate-200 truncate">{apiInspectorData.path}</span>
                    </div>

                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                        Request Payload
                      </div>
                      <pre className="bg-black/30 p-3 rounded-lg text-[11px] text-sky-200 overflow-x-auto">
                        {JSON.stringify(apiInspectorData.request, null, 2)}
                      </pre>
                    </div>

                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                        Response Payload
                      </div>
                      <pre className="bg-black/30 p-3 rounded-lg text-[11px] text-emerald-300 overflow-x-auto">
                        {JSON.stringify(apiInspectorData.response, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}