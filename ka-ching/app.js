const { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } = React;
const useClock = () => Date.now();
const dailySafeToSpend = (a, b, d) => Math.max(0, (a - b) / 100 / Math.max(1, d));
const summarizeCommitments = (records, today) => { const all = records.flatMap(r => r.schedule.map(x => ({ ...x, id: r.id, provider: r.provider, isUmi: r.isUmi }))); const unpaid = all.filter(x => !x.paid), month = today.slice(0, 7), sum = a => a.reduce((s, x) => s + Math.round(x.amount*100), 0)/100; return { reservedThisMonth: sum(unpaid.filter(x => x.due.startsWith(month))), activeThisMonth: records.filter(r => r.schedule.some(x => !x.paid && x.due.startsWith(month))).length, outstanding: sum(unpaid), activeOverall: records.filter(r => r.schedule.some(x => !x.paid)).length, totalPaid: sum(all.filter(x => x.paid)), dueThisMonth: sum(all.filter(x => x.due.startsWith(month))), overdue: sum(unpaid.filter(x => x.due < today)), comingUp: unpaid.filter(x => x.due >= today && Date.parse(x.due) - Date.parse(today) <= 14 * 86400000), total: sum(all) }; };
const groupCommitments = records => Object.values(records.reduce((a, r) => { (a[r.provider] ??= { key: r.provider, provider: r.provider, records: [] }).records.push(r); return a; }, {}));
const iconPaths = { Search: 'M21 21l-4.3-4.3 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0', Plus: 'M12 5v14M5 12h14', X: 'm18 6-12 12M6 6l12 12', ChevronLeft: 'm15 18-6-6 6-6', ChevronRight: 'm9 18 6-6-6-6', Check: 'm5 12 4 4L19 6', CircleCheck: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M8 12l3 3 5-6', WalletCards: 'M3 6h18v13H3z M3 10h18 M15 15h3', Home: 'm3 10 9-7 9 7v10h-6v-6H9v6H3z', ShoppingBag: 'M5 8h14l1 13H4z M9 9V6a3 3 0 0 1 6 0v3', ShoppingBasket: 'M3 10h18l-3 10H6z M8 10l4-7 4 7', Tag: 'M3 3h9l9 9-9 9-9-9z M7 7h.01', Zap: 'm13 2-9 12h7l-1 8 10-12h-7z', BookOpen: 'M12 6v15M3 4q5-2 9 2 4-4 9-2v15q-5-2-9 2-4-4-9-2z', Bus: 'M5 4h14v15H5z M5 12h14 M8 19v2 M16 19v2', CalendarDays: 'M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4', FolderKanban: 'M3 6h7l2 2h9v12H3z M8 11v6 M12 11v6 M16 11v6', Gift: 'M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9Q2 9 6 4q3-2 6 5 3-7 6-5 4 5-6 5', ReceiptText: 'M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h8 M8 16h5', Shield: 'M12 2 3 6v6q0 6 9 10 9-4 9-10V6z', Utensils: 'M4 3v7q0 3 3 3t3-3V3 M7 3v18 M19 3q-5 4-5 10h5v8' };
const icon = (name) => ({ size = 24, ...props }) => React.createElement('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', ...props }, React.createElement('path', { d: iconPaths[name] }));
const BookOpen = icon("BookOpen");
const Bus = icon("Bus");
const CalendarDays = icon("CalendarDays");
const Check = icon("Check");
const ChevronLeft = icon("ChevronLeft");
const ChevronRight = icon("ChevronRight");
const CircleCheck = icon("CircleCheck");
const FolderKanban = icon("FolderKanban");
const Gift = icon("Gift");
const Home = icon("Home");
const Plus = icon("Plus");
const ReceiptText = icon("ReceiptText");
const Search = icon("Search");
const Shield = icon("Shield");
const ShoppingBag = icon("ShoppingBag");
const ShoppingBasket = icon("ShoppingBasket");
const Tag = icon("Tag");
const Utensils = icon("Utensils");
const WalletCards = icon("WalletCards");
const X = icon("X");
const Zap = icon("Zap");
const wallets = ["Maybank", "RHB Bank", "TNG Wallet", "ShopeePay Wallet", "Cash on Hand"];
const archivedWallets = ["Main Bank", "TnG eWallet", "Savings"];
const financeWithoutExamples = (rows) => rows;
const financeAccounts = [...wallets, ...archivedWallets, "Unassigned"];
const financeViews = ["Overview", "Wallets", "Payments", "Commitments", "Insights", "Budgets", "Goals", "To Buy", "Settings"];
const money = (value) => "RM " + new Intl.NumberFormat("en-MY", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(value);
const dateFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Singapore" });
const financeDay = (now = Date.now()) => dateFormat.format(now);
const walletFor = (row) => financeAccounts.find(account => account === row.account) ?? "Unassigned";
const isTransaction = (row) => row.section === "Finance" && ["Income", "Expense", "Debt repayment"].includes(row.kind);
const cents = (value) => Math.round(value * 100);
const signedAmount = (row) => row.kind === "Income" ? row.amount : -row.amount;
function financeSnapshot(rows, now = Date.now(), reservedCommitments = 0) {
    const today = financeDay(now);
    const month = today.slice(0, 7);
    const [year, monthNumber, day] = today.split("-").map(Number);
    const daysLeft = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate() - day + 1;
    const records = financeWithoutExamples(rows).filter(row => row.section === "Finance");
    const transactions = records.filter(isTransaction);
    const balances = Object.fromEntries(financeAccounts.map(account => [account, 0]));
    let income = 0;
    let spending = 0;
    let spentToday = 0;
    const categories = new Map();
    for (const row of records) {
        const date = row.date?.slice(0, 10);
        if (date && date > today)
            continue;
        if (row.kind === "Opening balance") {
            balances[walletFor(row)] += cents(row.amount);
            continue;
        }
        if (!isTransaction(row))
            continue;
        balances[walletFor(row)] += cents(signedAmount(row));
        if (!date?.startsWith(month))
            continue;
        if (row.kind === "Income") {
            income += cents(row.amount);
        }
        else {
            const amount = cents(row.amount);
            const category = row.category || "Uncategorized";
            spending += amount;
            categories.set(category, (categories.get(category) ?? 0) + amount);
            if (date === today)
                spentToday += amount;
        }
    }
    const budgets = records.filter(row => row.kind === "Budget" && (!row.date || row.date.startsWith(month)));
    const budget = budgets.reduce((total, row) => total + cents(row.amount), 0);
    const dailyBudget = records.filter(row => row.kind === "Daily budget").at(-1)?.amount ?? null;
    const dailyBudgetRemaining = dailyBudget === null ? null : dailyBudget - spentToday / 100;
    const available = Math.max(0, wallets.reduce((total, wallet) => total + balances[wallet], 0));
    const budgetRemaining = budgets.length ? budget - spending : available;
    const monthlyAllowance = Math.min(available, Math.max(0, budgetRemaining));
    const monthlySafeToSpend = dailySafeToSpend(monthlyAllowance, cents(reservedCommitments), daysLeft);
    const safeToSpend = dailyBudgetRemaining === null
        ? monthlySafeToSpend : Math.min(monthlySafeToSpend, Math.max(0, dailyBudgetRemaining));
    return {
        today, month, daysLeft, safeToSpend, dailyBudget, dailyBudgetRemaining,
        balances: Object.fromEntries(financeAccounts.map(account => [account, balances[account] / 100])),
        archivedBalances: Object.fromEntries(archivedWallets.map(account => [account, balances[account] / 100])),
        monthlyBudgetRemaining: budgets.length ? budgetRemaining / 100 : null,
        income: income / 100, spending: spending / 100, spentToday: spentToday / 100, net: (income - spending) / 100,
        transactions, budgets, goals: records.filter(row => row.kind === "Savings goal"),
        categories: [...categories].map(([label, amount]) => ({ label, amount: amount / 100 })).sort((a, b) => b.amount - a.amount),
    };
}
function monthlyFlows(rows, today, count = 12) {
    const [year, month] = today.slice(0, 7).split("-").map(Number);
    const values = Array.from({ length: count }, (_, index) => {
        const date = new Date(Date.UTC(year, month - count + index, 1));
        const key = date.toISOString().slice(0, 7);
        return { key, income: 0, spending: 0 };
    });
    const byMonth = new Map(values.map(value => [value.key, value]));
    for (const row of rows) {
        if (!isTransaction(row) || !row.date || row.date.slice(0, 10) > today)
            continue;
        const value = byMonth.get(row.date.slice(0, 7));
        if (!value)
            continue;
        if (row.kind === "Income")
            value.income += cents(row.amount) / 100;
        else
            value.spending += cents(row.amount) / 100;
    }
    return values;
}
function financeBrief(rows, commitments) {
    const now = Date.now();
    const today = financeDay(now);
    const records = commitments?.records ?? [];
    const summary = commitments ? summarizeCommitments(records, today) : null;
    const finance = financeSnapshot(rows, now, summary?.reservedThisMonth ?? 0);
    const brief = "Ka-Ching ledger · Safe to spend today: " + money(finance.safeToSpend) +
        " · Monthly net cash flow: " + money(finance.net) + " · Spent today: " + money(finance.spentToday) + ".";
    if (!summary)
        return brief + " Perhutangan commitments have not been synced.";
    const personalTotal = records.filter(record => !record.isUmi)
        .reduce((total, record) => total + Math.round(record.total * 100), 0) / 100;
    const due = summary.comingUp.slice(0, 5).map(item => item.provider + " " + money(item.amount) + " due " + item.due);
    return brief + " Perhutangan commitments: " + money(summary.total) + " combined (" + money(personalTotal)
        + " personal); " + money(summary.reservedThisMonth) + " unpaid instalments reserved this month."
        + (due.length ? " Coming up: " + due.join("; ") + "." : " No unpaid instalments due in the next 14 days.");
}
const categories = [
    "Home", "Groceries", "Shopping", "Eating out", "Utilities", "Transport", "Study", "Bills", "Projects",
    "Self reward", "Food", "Income", "Other",
];
const entry = (fields) => ({
    id: crypto.randomUUID(), section: "Finance", weight: 0, done: true, ...fields,
});
const debtTypes = [
    ["atomepaylater", "Atome PayLater"], ["atomeloan", "Atome Loan"], ["atomecard", "Atome Card"],
    ["spaylater", "SPayLater"], ["sloan", "SLoan"], ["tiktokpaylater", "TikTok PayLater"],
    ["tiktokloan", "TikTok Loan"], ["boostpaylater", "Boost PayLater"],
];
function monthCalendarDates(month) {
    const [year, monthNumber] = month.split("-").map(Number);
    const first = Date.UTC(year, monthNumber - 1, 1);
    const firstVisible = first - new Date(first).getUTCDay() * 86_400_000;
    return Array.from({ length: 42 }, (_, index) => new Date(firstVisible + index * 86_400_000).toISOString().slice(0, 10));
}
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const motionDisabled = () => Boolean(document.querySelector('.kach-workspace[data-motion="off"]')) || window.matchMedia(reducedMotionQuery).matches;
function AnimatedValue({ value, duration = 950 }) {
    const match = value.match(/^([^\d-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/);
    const target = match ? Number(match[2].replace(/,/g, '')) : NaN;
    const decimals = match?.[2].split('.')[1]?.length ?? 0;
    const prefix = match?.[1] ?? '';
    const suffix = match?.[3] ?? '';
    const formatter = useMemo(() => new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals, maximumFractionDigits: decimals,
    }), [decimals]);
    const display = useRef(null);
    const last = useRef(0);
    useLayoutEffect(() => {
        const node = display.current;
        if (!node || !Number.isFinite(target))
            return;
        const motion = window.matchMedia(reducedMotionQuery);
        let frame = 0;
        const from = last.current;
        const start = performance.now();
        function render(amount) {
            last.current = amount;
            const text = prefix + formatter.format(amount) + suffix;
            if (node?.textContent !== text && node)
                node.textContent = text;
        }
        function tick(now) {
            if (motionDisabled()) {
                finish();
                return;
            }
            const progress = Math.min(1, (now - start) / duration);
            render(progress === 1 ? target : from + (target - from) * (1 - (1 - progress) ** 3));
            if (progress < 1)
                frame = requestAnimationFrame(tick);
        }
        function finish() {
            cancelAnimationFrame(frame);
            render(target);
        }
        if (motionDisabled() || from === target)
            finish();
        else {
            render(from);
            frame = requestAnimationFrame(tick);
        }
        function onMotionChange() { if (motion.matches)
            finish(); }
        motion.addEventListener('change', onMotionChange);
        return () => {
            cancelAnimationFrame(frame);
            motion.removeEventListener('change', onMotionChange);
        };
    }, [target, duration, formatter, prefix, suffix]);
    if (!Number.isFinite(target))
        return React.createElement(React.Fragment, null, value);
    return React.createElement(React.Fragment, null,
        React.createElement("span", { className: "animated-value", ref: display, "aria-hidden": "true" }),
        React.createElement("span", { className: "value-label" }, value));
}
const chartColors = ["#aecda7", "#65dba0", "#9ac5e9", "#edc56f", "#64c5c2"];
function CashFlowChart({ finance }) {
    const [range, setRange] = useState(12);
    const labels = new Intl.DateTimeFormat("en-MY", { month: "short", timeZone: "UTC" });
    const chart = monthlyFlows(finance.transactions, finance.today, range).map(row => ({
        ...row, label: labels.format(Date.parse(row.key + "-01T00:00:00Z")),
    }));
    const total = chart.reduce((sum, row) => ({ income: sum.income + row.income, spending: sum.spending + row.spending }), { income: 0, spending: 0 });
    const maxValue = Math.max(1, ...chart.flatMap(row => [row.income, row.spending]));
    const step = 10 ** Math.floor(Math.log10(maxValue));
    const ceiling = Math.ceil(maxValue / step) * step;
    return React.createElement("section", { className: "panel money-panel" },
        React.createElement("div", { className: "panelhead" },
            React.createElement("div", null,
                React.createElement("h3", null, "Money in & out"),
                React.createElement("p", null, "Cash flow from your transaction ledger")),
            React.createElement("div", { className: "seg" }, [[3, "Quarter"], [6, "6 months"], [12, "Year"]].map(([months, label]) => React.createElement("button", { type: "button", key: months, className: range === months ? "selected" : "", onClick: () => setRange(Number(months)) }, label)))),
        React.createElement("div", { className: "legend" },
            React.createElement("span", null,
                React.createElement("i", { className: "dot green" }),
                "In ",
                React.createElement("b", null,
                    React.createElement(AnimatedValue, { value: money(total.income) }))),
            React.createElement("span", null,
                React.createElement("i", { className: "dot gray" }),
                "Out ",
                React.createElement("b", null,
                    React.createElement(AnimatedValue, { value: money(total.spending) }))),
            React.createElement("span", null,
                "Kept ",
                React.createElement("b", { className: "accent" },
                    React.createElement(AnimatedValue, { value: money(total.income - total.spending) })))),
        React.createElement("div", { className: "finance-bars", role: "img", "aria-label": range + " months of cash flow, " + money(total.income) + " in and " + money(total.spending) + " out" },
            React.createElement("div", { className: "finance-axis", "aria-hidden": "true" }, [1, .75, .5, .25, 0].map(tick => React.createElement("span", { key: tick }, new Intl.NumberFormat("en-MY", { notation: "compact", maximumFractionDigits: 1 }).format(tick * ceiling)))),
            React.createElement("div", { className: "finance-bar-columns", key: range, "aria-hidden": "true" }, chart.map(row => React.createElement("div", { key: row.key, title: row.label + ": " + money(row.income) + " in, " + money(row.spending) + " out" },
                React.createElement("span", null,
                    React.createElement("i", { style: { height: row.income / ceiling * 100 + "%", background: "#67dba0" } }),
                    React.createElement("i", { style: { height: row.spending / ceiling * 100 + "%", background: "#87928b" } })),
                React.createElement("small", null, row.label))))));
}
function BalanceLine({ finance, balance }) {
    const [range, setRange] = useState(30);
    const today = Date.parse(finance.today + "T00:00:00Z");
    const movement = new Map();
    for (const row of finance.transactions) {
        if (!row.date || !wallets.some(wallet => wallet === walletFor(row)))
            continue;
        const day = row.date.slice(0, 10);
        movement.set(day, (movement.get(day) ?? 0) + signedAmount(row));
    }
    const values = [];
    let running = balance;
    for (let day = 0; day < range; day++) {
        values.unshift(running);
        const key = new Date(today - day * 86_400_000).toISOString().slice(0, 10);
        running -= movement.get(key) ?? 0;
    }
    const min = Math.min(...values);
    const span = Math.max(1, Math.max(...values) - min);
    const points = values.map((value, index) => (index * 600 / (range - 1)) + "," + (112 - (value - min) / span * 92)).join(" ");
    return React.createElement(React.Fragment, null,
        React.createElement("div", { className: "seg balance-range", role: "group", "aria-label": "Balance history range" }, [[30, "30 days"], [90, "90 days"], [365, "Year"]].map(([days, label]) => React.createElement("button", { type: "button", key: days, className: range === days ? "selected" : "", "aria-pressed": range === days, onClick: () => setRange(Number(days)) }, label))),
        React.createElement("div", { className: "mini-balance" },
            React.createElement("svg", { className: "balance-chart", viewBox: "0 0 600 130", preserveAspectRatio: "none", role: "img", "aria-label": "Wallet balance over the last " + (range === 365 ? "year" : range + " days") },
                React.createElement("defs", null,
                    React.createElement("linearGradient", { id: "kach-balance-fill", x2: "0", y2: "1" },
                        React.createElement("stop", { offset: "0", stopColor: "#65dba0", stopOpacity: ".24" }),
                        React.createElement("stop", { offset: "1", stopColor: "#65dba0", stopOpacity: "0" }))),
                React.createElement("polygon", { fill: "url(#kach-balance-fill)", points: "0,130 " + points + " 600,130" }),
                React.createElement("polyline", { fill: "none", stroke: "#65dba0", strokeWidth: "2", vectorEffect: "non-scaling-stroke", points: points }))));
}
function WalletCard({ finance, owner, openWallets, overview = false }) {
    const [index, setIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const [previous, setPrevious] = useState();
    const current = wallets[index];
    const touch = useRef(null);
    const blockTap = useRef(false);
    function press(event) {
        if (!event.isPrimary || (event.pointerType !== "touch" && event.pointerType !== "pen")) return;
        blockTap.current = false;
        touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null };
    }
    function drag(event) {
        const g = touch.current;
        if (!g || g.id !== event.pointerId) return;
        const dx = event.clientX - g.x, dy = event.clientY - g.y;
        if (!g.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 10) {
            g.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
            blockTap.current = true;
        }
        if (g.axis === "x" && !motionDisabled()) {
            event.currentTarget.classList.add("kach-wallet-dragging");
            event.currentTarget.style.setProperty("--kach-drag-x", Math.max(-42, Math.min(42, dx * .34)) + "px");
        }
    }
    function release(event, cancelled = false) {
        const g = touch.current;
        if (!g || g.id !== event.pointerId) return;
        touch.current = null;
        event.currentTarget.classList.remove("kach-wallet-dragging");
        event.currentTarget.style.removeProperty("--kach-drag-x");
        const dx = event.clientX - g.x, dy = event.clientY - g.y;
        if (!cancelled && g.axis !== "y" && Math.abs(dx) >= 46 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            blockTap.current = true;
            move(dx < 0 ? 1 : -1);
        }
    }
    function tap(event) {
        if (event.detail && blockTap.current) { blockTap.current = false; return; }
        blockTap.current = false;
        setFlipped(value => !value);
    }
    function move(direction) {
        setPrevious(motionDisabled() ? undefined : { index, direction });
        setIndex((index + direction + wallets.length) % wallets.length);
        setFlipped(false);
    }
    function face(wallet, back = false) {
        return React.createElement("span", { className: "card-rotator" + (back ? " flipped" : "") },
            React.createElement("span", { className: "card-face card-front" },
                React.createElement("strong", null, wallet),
                React.createElement("span", { className: "brandicon" }, "K"),
                React.createElement("span", { className: "chip" }, "?"),
                React.createElement("span", { className: "cardnumber" },
                    React.createElement(AnimatedValue, { value: money(finance.balances[wallet]) })),
                React.createElement("span", { className: "cardmeta" },
                    React.createElement("small", null, "Wallet owner"),
                    owner)),
            React.createElement("span", { className: "card-face card-back" },
                React.createElement("span", { className: "magnetic-strip" }),
                React.createElement("span", { className: "signature-strip" }, "KA-CHING"),
                React.createElement("strong", null, wallet),
                React.createElement("small", null, "Tracked in your finance ledger")));
    }
    return React.createElement("section", { className: "panel cards-panel" + (overview ? " kach-overview-wallet" : "") },
        React.createElement("div", { className: "panelhead" },
            React.createElement("div", null,
                React.createElement("h3", null, "Accounts & Wallets"),
                React.createElement("p", null, "Swipe to switch · Tap to flip")),
            openWallets && React.createElement("button", { type: "button", className: "smallbutton", onClick: openWallets }, "All wallets")),
        React.createElement("div", { className: "cardstage balance-stage" },
            React.createElement("div", { className: "backcard one" }),
            React.createElement("div", { className: "backcard two" }),
            previous && React.createElement("span", { key: previous.index, className: "bankcard card-exit" + (previous.direction < 0 ? " swap-left" : ""), "aria-hidden": "true", onAnimationEnd: () => setPrevious(undefined) }, face(wallets[previous.index])),
            React.createElement("button", { type: "button", className: "bankcard kach-swipe-card", "aria-label": "Flip " + current + " wallet card", "aria-pressed": flipped,
                onClick: tap, onPointerDown: press, onPointerMove: drag, onPointerUp: event => release(event), onPointerCancel: event => release(event, true), onLostPointerCapture: event => release(event, true), onDragStart: event => event.preventDefault() },
                React.createElement("span", { key: current, className: "card-arrival" + (previous ? " card-enter" : "") + (previous?.direction === -1 ? " swap-left" : "") }, face(current, flipped)))),
        React.createElement("span", { className: "kach-sr-only", role: "status", "aria-live": "polite" }, current + " wallet, " + (index + 1) + " of " + wallets.length),
        React.createElement("div", { className: "cardcontrols" },
            React.createElement("button", { type: "button", className: "round", "aria-label": "Previous wallet", onClick: () => move(-1) },
                React.createElement(ChevronLeft, null)),
            React.createElement("div", { className: "dots" }, wallets.map((wallet, position) => React.createElement("i", { className: position === index ? "on" : "", key: wallet }))),
            React.createElement("button", { type: "button", className: "round", "aria-label": "Next wallet", onClick: () => move(1) },
                React.createElement(ChevronRight, null))),
        React.createElement("div", { className: "cardfoot" },
            React.createElement("div", null,
                React.createElement("span", null, "Safe to spend today"),
                React.createElement("strong", null,
                    React.createElement(AnimatedValue, { value: money(finance.safeToSpend) }))),
            React.createElement("div", { className: "pills" },
                React.createElement("span", null,
                    finance.daysLeft,
                    " days left this month"))));
}
function SpendingPanel({ finance, openInsights }) {
    return React.createElement("section", { className: "panel spending" },
        React.createElement("div", { className: "panelhead" },
            React.createElement("div", null,
                React.createElement("h3", null, "Where your money went"),
                React.createElement("p", null,
                    finance.month,
                    " ? ",
                    money(finance.spending),
                    " spent")),
            openInsights && React.createElement("button", { type: "button", className: "smallbutton", onClick: openInsights }, "Details")),
        React.createElement("div", { className: "stackbar" }, finance.categories.map((category, index) => React.createElement("span", { key: category.label, style: { width: category.amount / (finance.spending || 1) * 100 + "%", background: chartColors[index % chartColors.length] } }))),
        finance.categories.length === 0 && React.createElement("p", { className: "muted" }, "Log expenses to see spending by category."),
        finance.categories.map((category, index) => React.createElement("div", { className: "categoryrow", key: category.label },
            React.createElement("span", { className: "categoryicon", style: { color: chartColors[index % chartColors.length] } },
                React.createElement(CategoryIcon, { category: category.label })),
            React.createElement("strong", null, category.label),
            React.createElement("small", null,
                Math.round(category.amount / (finance.spending || 1) * 100),
                "%"),
            React.createElement("b", null, money(category.amount)))));
}
function MoneyRain() {
    return React.createElement("div", { className: "finance-atmosphere", "aria-hidden": "true" },
        React.createElement("div", { className: "money-rain" }, Array.from({ length: 10 }, (_, index) => {
            const size = 22 + index % 5 * 5;
            return React.createElement("span", { key: index, className: "falling-money coin-type-" + index % 3, style: { left: (index * 41.7 + 13) % 96 + "%", width: size, height: size,
                    animationDelay: -(index * 1.73 % 17) + "s", animationDuration: 13 + index % 7 * 2 + "s" } },
                React.createElement("span", { className: "coin-face" }, "RM"));
        })));
}
function WalletOptions() {
    return wallets.map(wallet => React.createElement("option", { key: wallet }, wallet));
}
const categoryIcons = {
    home: Home,
    groceries: ShoppingBasket,
    shopping: ShoppingBag,
    "eating out": Utensils,
    food: Utensils,
    utilities: Zap,
    transport: Bus,
    study: BookOpen,
    bills: ReceiptText,
    projects: FolderKanban,
    "self reward": Gift,
    income: CircleCheck,
};
function CategoryIcon({ category, size = 17 }) {
    const key=String(category || "").trim().toLowerCase();
    const Icon = Object.hasOwn(categoryIcons,key) ? categoryIcons[key] : Tag;
    return React.createElement(typeof Icon === "function" ? Icon : Tag, { size: size, "aria-hidden": "true" });
}
function TransactionList({ rows, remove, edit }) {
    if (!rows.length)
        return React.createElement("p", { className: "muted" }, "No transactions to show.");
    return React.createElement("div", { className: "transactions" }, rows.map(row => {
        const account = walletFor(row);
        const archived = archivedWallets.some(wallet => wallet === account);
        return React.createElement("article", { className: "transaction", key: row.id },
            React.createElement("span", { className: "txicon tag" },
                React.createElement(CategoryIcon, { category: row.category || "Other", size: 20 })),
            React.createElement("div", { className: "txdetails" },
                React.createElement("strong", null, row.title),
                React.createElement("small", null,
                    row.date?.slice(0, 10) || "Undated",
                    " \u00B7 ",
                    row.category || "Uncategorized",
                    " \u00B7 ",
                    archived ? "Archived · " : "",
                    account),
                row.notes && React.createElement("small", null, row.notes)),
            React.createElement("strong", { className: row.kind === "Income" ? "kach-in" : "kach-out" },
                row.kind === "Income" ? "+" : "−",
                money(Math.abs(row.amount))),
            edit && !row.parentId && row.kind !== "Debt repayment" && React.createElement("button", { type: "button", className: "control-button", "aria-label": "Edit " + row.title, onClick: () => edit(row) }, "Edit"),
            remove && React.createElement("button", { type: "button", className: "control-button", "aria-label": "Delete " + row.title, onClick: () => remove(row) }, "Delete"));
    }));
}
function LocalFinanceWorkspace({ view, setView, addOpen, setAddOpen, hostedReadOnly, bundle, refresh, signOut }) {
    const rows=bundle.rows??[];
    const [ready, setReady] = useState(true);
    const busy = true;
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const [walletCategory, setWalletCategory] = useState("All accounts");
    const [editingTransaction, setEditingTransaction] = useState(null);
    const [paymentWallet, setPaymentWallet] = useState("All wallets");
    const [search, setSearch] = useState("");
    const [importWallet, setImportWallet] = useState("Maybank");
    const [legacyCount, setLegacyCount] = useState(0);
    const commitmentSnapshot = bundle.commitments;
    const [commitmentsConfigured, setCommitmentsConfigured] = useState(true);
    const [commitmentBusy, setCommitmentBusy] = useState(false);
    const [commitmentError, setCommitmentError] = useState("");
    const [selectedProfile, setSelectedProfile] = useState("");
    const [animation, setAnimation] = useState(()=>{try{return localStorage.getItem("ka-ching:motion:"+bundle.identity)!=="off";}catch{return true;}});
    const [settingsNote, setSettingsNote] = useState("");
    const labels={Sayang:"Capiq",Baby:"Eisya",Everyone:"Shared"};
    const activeProfile=bundle.scope.allowed.includes(selectedProfile)?selectedProfile:"";
    const profileFilter=(className="kc-profile-filter")=>React.createElement("label",{className},"Finance profile",React.createElement("select",{value:activeProfile,onChange:event=>setSelectedProfile(event.target.value)},React.createElement("option",{value:""},"All permitted profiles"),bundle.scope.allowed.map(person=>React.createElement("option",{key:person,value:person},labels[person]||person))));
    const changeMotion=event=>{const enabled=event.target.checked;setAnimation(enabled);try{localStorage.setItem("ka-ching:motion:"+bundle.identity,enabled?"on":"off");setSettingsNote("");}catch{setSettingsNote("Browser storage is unavailable. This choice lasts until you close the page.");}};
    const commitmentActivity = bundle.activity??[];
    const [calendarMonth, setCalendarMonth] = useState(() => financeDay().slice(0, 7));
    const [selectedDate, setSelectedDate] = useState(() => financeDay());
    const [debtSearch, setDebtSearch] = useState("");
    const [debtStatusFilter, setDebtStatusFilter] = useState("all");
    const [debtTypeFilter, setDebtTypeFilter] = useState("all");
    const [debtBusy, setDebtBusy] = useState(false);
    const [debtNotice, setDebtNotice] = useState("");
    const supabaseConnected = true;
    const [hostedLedgerWritable, setHostedLedgerWritable] = useState(false);
    const ledgerReadOnly = hostedReadOnly && !hostedLedgerWritable;
    const [cloudFinanceReady, setCloudFinanceReady] = useState(false);
    const [cloudFinanceBusy, setCloudFinanceBusy] = useState(false);
    const [cloudFinanceError, setCloudFinanceError] = useState("");
    const [cloudFinanceSyncVersion, setCloudFinanceSyncVersion] = useState(0);
    const [supabaseAuthBusy, setSupabaseAuthBusy] = useState(false);
    const [supabaseAuthError, setSupabaseAuthError] = useState("");
    const [transactionInbox, setTransactionInbox] = useState([]);
    const [transactionInboxLoaded, setTransactionInboxLoaded] = useState(false);
    const [transactionInboxBusy, setTransactionInboxBusy] = useState(false);
    const [transactionInboxError, setTransactionInboxError] = useState("");
    const [transactionInboxNotice, setTransactionInboxNotice] = useState("");
    const [reviewWallets, setReviewWallets] = useState({});
    const [reviewCategories, setReviewCategories] = useState({});
    const [commitmentTab, setCommitmentTab] = useState("overview");
    const [goalAmounts, setGoalAmounts] = useState({});
    const [goalAccounts, setGoalAccounts] = useState({});
    const saving = useRef(false);
    const cloudFinanceReadyRef = useRef(false);
    const cloudFinanceRevisionRef = useRef(null);
    const dialog = useRef(null);
    const owner = "Ka-Ching";
    const now = useClock();
    const commitmentRecords = commitmentSnapshot?.records ?? [];
    const commitmentSummary = summarizeCommitments(commitmentRecords, financeDay(now));
    const visibleCommitments = activeProfile ? commitmentRecords.filter(record => MembershipCore.normalize(record.person)===activeProfile) : commitmentRecords;
    const visibleDebtNames = new Set(visibleCommitments.map(record=>record.id));
    const visibleHistory = commitmentActivity.filter(item=>visibleDebtNames.has(item.debtId));
    const visibleCommitmentSummary = summarizeCommitments(visibleCommitments, financeDay(now));
    const finance = financeSnapshot(rows, now, commitmentSummary.reservedThisMonth);
    const actionablePayments = visibleCommitments.flatMap(record => record.schedule.filter(item => !item.paid).map(item => ({ ...item, provider: record.provider }))).sort((a,b) => a.due.localeCompare(b.due));
    const firstOverdue = actionablePayments.find(item => item.due < finance.today);
    const nextPayment = firstOverdue ?? actionablePayments.find(item => item.due >= finance.today);
    const dueText = nextPayment ? new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(nextPayment.due + "T00:00:00Z")) : "";
    const selectedInstalments = visibleCommitments.flatMap(record => record.schedule
        .filter(instalment => instalment.due === selectedDate)
        .map(instalment => ({ ...instalment, debtId: record.id, provider: record.provider, isUmi: record.isUmi })));
    const calendarDates = monthCalendarDates(calendarMonth);
    const debtsFiltered = visibleCommitments.filter(record => {
        const text = [record.name, record.provider, record.debtType, record.note].filter(Boolean).join(" ").toLowerCase();
        const matchesSearch = text.includes(debtSearch.trim().toLowerCase());
        const unpaid = record.schedule.filter(item => !item.paid);
        const matchesStatus = debtStatusFilter === "all" || (debtStatusFilter === "active" && unpaid.length > 0)
            || (debtStatusFilter === "settled" && unpaid.length === 0)
            || (debtStatusFilter === "overdue" && unpaid.some(item => item.due < finance.today));
        return matchesSearch && matchesStatus && (debtTypeFilter === "all" || record.debtType === debtTypeFilter);
    });
    const filteredDebtGroups = groupCommitments(debtsFiltered);
    const sorted = finance.transactions.filter(row=>row.date && row.date<=finance.today).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    const filtered = sorted.filter(row => (paymentWallet === "All wallets" || walletFor(row) === paymentWallet)
        && (row.title + " " + (row.notes ?? "") + " " + (row.category ?? "")).toLowerCase().includes(search.trim().toLowerCase()));
    const totalBalance = wallets.reduce((sum, wallet) => sum + finance.balances[wallet], 0);
    const insightMonths = monthlyFlows(finance.transactions, finance.today, 12);
    const recordedInsightMonths = insightMonths.filter(month => month.income || month.spending);
    const averageIncome = recordedInsightMonths.length
        ? recordedInsightMonths.reduce((sum, month) => sum + month.income, 0) / recordedInsightMonths.length : 0;
    const averageSpending = recordedInsightMonths.length
        ? recordedInsightMonths.reduce((sum, month) => sum + month.spending, 0) / recordedInsightMonths.length : 0;
    const bestMonth = recordedInsightMonths.reduce((best, month) => !best || month.income - month.spending > best.income - best.spending ? month : best, null);
    useEffect(() => { const el = dialog.current; if (addOpen && el && !el.open)
        el.showModal(); if (!addOpen && el?.open)
        el.close(); }, [addOpen]);
    const noop = event => { event?.preventDefault?.(); setError("This candidate does not change your finance records."); };
    const refreshCommitments = () => refresh(), refreshTransactionInbox = noop, reviewCapturedTransaction = noop, addTransaction = noop, saveOpening = noop, saveDailyBudget = noop, savePlan = noop, updateGoal = noop, adjustGoal = noop, changeMonthlyContribution = noop, deleteTransaction = noop, deleteLedgerItem = noop, upload = noop, migrate = noop, download = noop, connectSupabase = noop, disconnectSupabase = noop, addDebt = noop, markAsPaid = noop;
    return React.createElement("section", { className: "kach-workspace", "data-motion": animation?"on":"off", "aria-labelledby": "kach-title" },
        animation && React.createElement(MoneyRain, null),
        React.createElement("header", { className: "topbar" },
            React.createElement("div", { className: "finance-identity" },
                React.createElement("h2", { id: "kach-title", className: "finance-title" }, "Ka-Ching"),
                React.createElement("small", null, "Finance & Analytics")),
            React.createElement("div", { className: "finance-tools" },
                React.createElement("label", { className: "searchtop" },
                    React.createElement(Search, { size: 18, "aria-hidden": "true" }),
                    React.createElement("input", { type: "search", "aria-label": "Search payments", placeholder: "Search payments", value: search, onChange: event => setSearch(event.target.value), onKeyDown: event => { if (event.key === "Enter")
                            setView("Payments"); } })),
                React.createElement("button", { type: "button", className: "circle mint", "aria-label": "Quick add transaction", title: "Add transaction", disabled: true, onClick: () => { setError(""); setAddOpen(true); } },
                    React.createElement(Plus, { size: 22 })),
                React.createElement("span", { className: "avatar", title: owner, "aria-label": owner }, owner.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join("").toUpperCase()))),
        React.createElement("div", { className: "page" },
            React.createElement("div", { className: "pagehead" },
                React.createElement("div", null,
                    React.createElement("h1", null, view),
                    React.createElement("p", null,
                        owner,
                        "\u2019s finance workspace"))),
            React.createElement("div", { className: "route-stage", key: view },
                view === "To Buy" && React.createElement(ToBuy, {identity:bundle.identity}),
                hostedReadOnly && bundle.rows !== null && ["Wallets","Payments","Budgets","Goals"].includes(view) && React.createElement("p",{className:"muted",role:"status"},"Existing finance records are read-only in this build."),
                bundle.rows === null && !["Commitments","To Buy","Settings"].includes(view) && React.createElement("section",{className:"panel kach-panel"},React.createElement("p",{role:"status"},bundle.ledgerStatus==="not-shared"?"No personal wallet ledger is available for this account. Your permitted debts and instalments are still available.":"The wallet ledger could not be loaded. No unverified balances are shown."),React.createElement("div",{className:"kach-inline"},React.createElement("button",{type:"button",className:"control-button primary",onClick:()=>setView("Commitments")},"View commitments"),bundle.ledgerStatus!=="not-shared"&&React.createElement("button",{type:"button",className:"control-button",onClick:()=>refresh()},"Retry ledger"))),
                notice && React.createElement("p", { role: "status", className: "kach-feedback" }, notice),
                error && !addOpen && React.createElement("p", { role: "alert", className: "kach-error" }, error),
                cloudFinanceError && React.createElement("p", { role: "alert", className: "kach-error" }, cloudFinanceError),
                !ready && !error && React.createElement("p", { role: "status" }, "Loading finance ledger\u2026"),
                ready && bundle.rows !== null && view === "Overview" && React.createElement(React.Fragment, null,
                    React.createElement("section", { className: "kach-overview-summary", "aria-label": "Today at a glance" },
                        React.createElement("div", { className: "kach-summary-card" },
                            React.createElement("span", null, "Safe to spend today"),
                            React.createElement("strong", null, money(finance.safeToSpend)),
                            React.createElement("small", null, "After reserved instalments")),
                        React.createElement("button", { className: "kach-summary-card kach-due-card", type: "button", onClick: () => setView("Commitments"), "aria-label": "View commitments" },
                            React.createElement("span", { className: firstOverdue ? "kach-overdue-badge" : "" }, firstOverdue ? "Overdue payment" : "Next payment"),
                            React.createElement("strong", null, nextPayment ? money(nextPayment.amount) : "None due"),
                            React.createElement("small", null, nextPayment ? nextPayment.provider + " · " + (nextPayment.due === finance.today ? "Due today" : dueText) : "No unpaid instalments"))),
                    React.createElement("div", { className: "overview-top" },
                        React.createElement(WalletCard, { finance: finance, owner: owner, overview: true, openWallets: () => setView("Wallets") }),
                        React.createElement("div", { className: "overview-right" },
                            React.createElement("section", { className: "panel balance-panel" },
                                React.createElement("div", { className: "panelhead" },
                                    React.createElement("div", null,
                                        React.createElement("h3", null, "Wallet balance"),
                                        React.createElement("p", null, "Across your accounts and wallets"))),
                                React.createElement("div", { className: "balance-row" },
                                    React.createElement("div", null,
                                        React.createElement("strong", null,
                                            React.createElement(AnimatedValue, { value: money(totalBalance) })),
                                        React.createElement("p", { className: "positive" }, finance.month)),
                                    React.createElement("div", { className: "balance-stats" }, [
                                        ["Spent today", finance.spentToday], ["Daily remaining", finance.dailyBudgetRemaining ?? 0], ["Safe to spend", finance.safeToSpend],
                                        ["Money in", finance.income], ["Monthly net", finance.net],
                                    ].map(([label, value]) => React.createElement("div", { key: label },
                                        React.createElement("small", null, label),
                                        React.createElement("b", null,
                                            React.createElement(AnimatedValue, { value: money(Number(value)) })))))),
                                React.createElement(BalanceLine, { finance: finance, balance: totalBalance })),
                            React.createElement(CashFlowChart, { finance: finance }))),
                    React.createElement("div", { className: "overview-bottom" },
                        React.createElement(SpendingPanel, { finance: finance, openInsights: () => setView("Insights") }),
                        React.createElement("section", { className: "panel" },
                            React.createElement("div", { className: "panelhead" },
                                React.createElement("div", null,
                                    React.createElement("h3", null, "Latest payments"),
                                    React.createElement("p", null, "Your recent wallet activity")),
                                React.createElement("button", { type: "button", className: "smallbutton", onClick: () => setView("Payments") }, "See all")),
                            React.createElement(TransactionList, { rows: sorted.slice(0, 6) })),
                        React.createElement("div", { className: "rightstack" },
                            React.createElement("section", { className: "panel safe" },
                                React.createElement("h3", null, "Remaining spending today"),
                                React.createElement("strong", null,
                                    React.createElement(AnimatedValue, { value: finance.dailyBudgetRemaining === null
                                            ? "Not set"
                                            : money(finance.dailyBudgetRemaining) })),
                                React.createElement("small", null,
                                    "Daily limit: ",
                                    finance.dailyBudget === null ? "Not set" : money(finance.dailyBudget)),
                                React.createElement("small", null,
                                    "Spent today: ",
                                    money(finance.spentToday)),
                                React.createElement("button", { type: "button", className: "smallbutton", onClick: () => setView("Budgets") }, "Manage spending limit")),
                            React.createElement("section", { className: "panel safe" },
                                React.createElement("h3", null, "Safe to spend today"),
                                React.createElement("strong", null,
                                    React.createElement(AnimatedValue, { value: money(finance.safeToSpend) })),
                                React.createElement("small", null,
                                    finance.daysLeft,
                                    " days left this month"),
                                finance.dailyBudgetRemaining !== null && React.createElement("small", { className: finance.dailyBudgetRemaining < 0 ? "budget-negative" : "" },
                                    "Daily limit remaining: ",
                                    money(finance.dailyBudgetRemaining)),
                                commitmentSummary.reservedThisMonth > 0 && React.createElement("small", null,
                                    money(commitmentSummary.reservedThisMonth),
                                    " reserved for instalments")),
                            React.createElement("section", { className: "panel" },
                                React.createElement("h3", null, "Savings"),
                                React.createElement("p", null,
                                    React.createElement(AnimatedValue, { value: money(finance.balances.Savings) })),
                                React.createElement("button", { type: "button", className: "smallbutton", onClick: () => setView("Goals") }, "View savings goals")),
                            React.createElement("section", { className: "panel" },
                                React.createElement("div", { className: "panelhead" },
                                    React.createElement("div", null,
                                        React.createElement("h3", null, "Coming up bills"),
                                        React.createElement("p", null, "Unpaid instalments \u00B7 next 14 days")),
                                    React.createElement("button", { type: "button", className: "smallbutton", onClick: () => setView("Commitments") }, "All")),
                                !commitmentsConfigured ? React.createElement("p", null, "Configure Perhutangan to sync commitments.")
                                    : visibleCommitmentSummary.comingUp.length ? visibleCommitmentSummary.comingUp.slice(0, 4).map(item => React.createElement("div", { className: "billrow", key: item.id + ":" + item.number },
                                        React.createElement("div", { className: "datebox" },
                                            React.createElement("strong", null, item.due.slice(8, 10)),
                                            React.createElement("small", null, item.due.slice(5, 7))),
                                        React.createElement("div", null,
                                            React.createElement("strong", null, item.provider),
                                            React.createElement("small", null, item.due)),
                                        React.createElement("b", null, money(item.amount))))
                                        : React.createElement("p", null, commitmentSnapshot ? "No unpaid instalments due in the next 14 days." : "Loading synced commitments…"))))),
                ready && bundle.rows !== null && view === "Wallets" && React.createElement("div", { className: "twocol" },
                    React.createElement(WalletCard, { finance: finance, owner: owner }),
                    React.createElement("div", null,
                        React.createElement("label", { className: "kach-inline" },
                            "Account type ",
                            React.createElement("select", { value: walletCategory, onChange: event => setWalletCategory(event.target.value) },
                                React.createElement("option", null, "All accounts"),
                                React.createElement("option", null, "Banks"),
                                React.createElement("option", null, "E-wallets"),
                                React.createElement("option", null, "Cash"))),
                        React.createElement("div", { className: "kach-wallets" }, wallets.filter(wallet => walletCategory === "All accounts"
                            || (walletCategory === "Banks" && (wallet === "Maybank" || wallet === "RHB Bank"))
                            || (walletCategory === "E-wallets" && wallet.endsWith("Wallet"))
                            || (walletCategory === "Cash" && wallet === "Cash on Hand")).map(wallet => {
                            const opening = rows.find(row => row.section === "Finance" && row.kind === "Opening balance" && row.account === wallet);
                            return React.createElement("article", { className: "panel kach-panel", key: wallet },
                                React.createElement(WalletCards, { size: 22, "aria-hidden": "true" }),
                                React.createElement("h2", null, wallet),
                                React.createElement("strong", { className: "kach-balance" }, money(finance.balances[wallet])),
                                !hostedReadOnly && React.createElement("form", { className: "kach-inline", onSubmit: event => saveOpening(event, wallet) },
                                    React.createElement("label", null,
                                        "Opening balance (RM)",
                                        React.createElement("input", { name: "opening", type: "number", step: "0.01", min: "-999999999", max: "999999999", defaultValue: opening?.amount ?? 0, required: true })),
                                    React.createElement("button", { className: "control-button", disabled: busy }, "Save balance"),
                                    opening && React.createElement("button", { type: "button", className: "control-button", disabled: busy, onClick: () => deleteLedgerItem(opening) }, "Delete opening balance")));
                        })))),
                ready && bundle.rows !== null && view === "Payments" && React.createElement("section", { className: "panel activitypanel kach-panel" },
                    React.createElement("div", { className: "panelhead" },
                        React.createElement("div", null,
                            React.createElement("h2", null, "Money in & out"),
                            React.createElement("p", null, "Review recorded income and expenses by wallet.")),
                        !hostedReadOnly && React.createElement("button", { type: "button", className: "control-button primary", onClick: () => { setError(""); setAddOpen(true); } },
                            React.createElement(Plus, { size: 16 }),
                            " Add transaction")),
                    React.createElement("div", { className: "kach-inline" },
                        React.createElement("label", null,
                            "Search transactions",
                            React.createElement("input", { type: "search", value: search, onChange: event => setSearch(event.target.value) })),
                        React.createElement("label", null,
                            "Account filter",
                            React.createElement("select", { value: paymentWallet, onChange: event => setPaymentWallet(event.target.value) },
                                React.createElement("option", null, "All wallets"),
                                React.createElement("optgroup", { label: "Active accounts" },
                                    React.createElement(WalletOptions, null)),
                                React.createElement("optgroup", { label: "Archived history" }, archivedWallets.map(account => React.createElement("option", { key: account }, account)))))),
                    React.createElement(TransactionList, { rows: filtered, remove: hostedReadOnly ? undefined : deleteTransaction, edit: hostedReadOnly ? undefined : row => { setEditingTransaction(row); setError(""); setAddOpen(true); } })),
                !hostedReadOnly && ready && bundle.rows !== null && view === "Payments" && React.createElement("section", { className: "panel activitypanel kach-panel", "aria-labelledby": "transaction-inbox-title" },
                    React.createElement("div", { className: "panelhead" },
                        React.createElement("div", null,
                            React.createElement("h2", { id: "transaction-inbox-title" }, "Incoming transaction review"),
                            React.createElement("p", null, "Captured events stay out of your balances until you approve them.")),
                        React.createElement("button", { type: "button", className: "control-button", onClick: () => void refreshTransactionInbox(), disabled: transactionInboxBusy || !supabaseConnected }, transactionInboxBusy ? "Loading…" : "Refresh queue")),
                    transactionInboxNotice && React.createElement("p", { role: "status", className: "kach-feedback" }, transactionInboxNotice),
                    transactionInboxError && React.createElement("p", { role: "alert", className: "kach-error" }, transactionInboxError),
                    !supabaseConnected && React.createElement("p", { role: "status" }, "Connect your authorized finance account to access captured transactions."),
                    ledgerReadOnly && React.createElement("p", { role: "status" }, "Captured transactions can be reviewed here. Posting and dismissal are disabled."),
                    !ledgerReadOnly && supabaseConnected && !cloudFinanceReady && React.createElement("p", { role: "status" }, "Sync the Finance ledger before approving any transaction."),
                    transactionInboxLoaded && transactionInbox.length === 0 && !transactionInboxBusy && !transactionInboxError
                        && supabaseConnected && React.createElement("p", null, "No transaction events are waiting for review."),
                    transactionInbox.map(event => {
                        const canApprove = !ledgerReadOnly && event.transactionStatus === "posted" && cloudFinanceReady && !transactionInboxBusy;
                        const amount = new Intl.NumberFormat("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                            .format(event.amountMinor / 100);
                        return React.createElement("article", { className: "panel kach-panel", key: event.id },
                            React.createElement("div", { className: "panelhead" },
                                React.createElement("div", null,
                                    React.createElement("h3", null, event.merchant || event.provider),
                                    React.createElement("p", null,
                                        event.provider,
                                        " \u00B7 ",
                                        event.source,
                                        " \u00B7 ",
                                        event.transactionDate),
                                    event.accountLabel && React.createElement("p", null,
                                        "Source account: ",
                                        event.accountLabel)),
                                React.createElement("strong", null,
                                    event.currency,
                                    " ",
                                    amount)),
                            React.createElement("p", null,
                                "Reported status: ",
                                event.transactionStatus,
                                ". Review the source details before adding it to your ledger."),
                            event.currency !== "MYR" && React.createElement("p", { role: "status" }, "Only MYR events can currently be posted to the Finance ledger."),
                            event.transactionStatus !== "posted" && React.createElement("p", { role: "status" }, "Pending, failed, and reversed events cannot change balances."),
                            React.createElement("div", { className: "kach-inline" },
                                React.createElement("label", null,
                                    "Post to",
                                    React.createElement("select", { disabled: ledgerReadOnly, value: reviewWallets[event.id] ?? wallets[0], onChange: change => setReviewWallets(previous => ({ ...previous, [event.id]: change.target.value })) },
                                        React.createElement(WalletOptions, null))),
                                React.createElement("label", null,
                                    "Category",
                                    React.createElement("input", { disabled: ledgerReadOnly, "aria-label": "Category for " + (event.merchant || event.provider), maxLength: 60, value: reviewCategories[event.id] ?? event.category ?? "Uncategorized", onChange: change => setReviewCategories(previous => ({ ...previous, [event.id]: change.target.value })) })),
                                React.createElement("button", { type: "button", className: "control-button primary", disabled: !canApprove || event.currency !== "MYR", onClick: () => void reviewCapturedTransaction(event, "approve") }, "Approve & add"),
                                React.createElement("button", { type: "button", className: "control-button", disabled: ledgerReadOnly || transactionInboxBusy, onClick: () => void reviewCapturedTransaction(event, "dismiss") }, "Dismiss")));
                    })),
                ready && view === "Commitments" && React.createElement("section", { className: "panel activitypanel commitment-section-nav" },
                    React.createElement("div", { className: "panelhead" },
                        React.createElement("div", null,
                            React.createElement("small", { className: "eyebrow" }, "Perhutangan"),
                            React.createElement("h2", null, "Commitments"),
                            React.createElement("p", null, commitmentSnapshot ? "Last synced " + new Date(commitmentSnapshot.syncedAt).toLocaleString() : "Debt schedules, payment history and due dates")),
                        React.createElement("button", { type: "button", className: "control-button primary", onClick: () => void refreshCommitments(), disabled: commitmentBusy || !supabaseConnected }, commitmentBusy ? "Syncing…" : "Sync now")),
                    commitmentError && React.createElement("p", { role: "alert", className: "kach-error" }, commitmentError),
                    commitmentsConfigured === false && React.createElement("p", null, "The server's DebtTracker connection is incomplete."),
                    !supabaseConnected && commitmentsConfigured === true && React.createElement("p", { role: "status" }, "Connect your DebtTracker account in Finance Settings to sync."),
                    debtNotice && React.createElement("p", { role: "status", className: "kach-feedback" }, debtNotice),
                    React.createElement("div", { className: "seg commitment-tabs", role: "group", "aria-label": "Commitment sections" }, [["overview", "Overview"], ["calendar", "Calendar"], ["debts", "Debts"], ["history", "History"]].map(([tab, label]) => React.createElement("button", { type: "button", key: tab, className: commitmentTab === tab ? "selected" : "", "aria-pressed": commitmentTab === tab, onClick: () => setCommitmentTab(tab) }, label)))),
                ready && view === "Commitments" && commitmentTab === "overview" && React.createElement("section", { className: "panel activitypanel kach-panel" },
                    commitmentError && React.createElement("p", { role: "alert", className: "kach-error" }, commitmentError),
                    commitmentSnapshot && !commitmentSnapshot.paymentsVerified && React.createElement("p", { role: "status" }, "Supabase did not provide payment status; instalment totals conservatively assume unpaid unless the debt itself is marked paid."),
                    React.createElement("div", { className: "metrics commitment-stats" },
                        React.createElement("div", { className: "metric" },
                            React.createElement("small", null, "Total outstanding this month"),
                            React.createElement("strong", null, money(visibleCommitmentSummary.reservedThisMonth)),
                            React.createElement("span", null, "Unpaid instalments due this month")),
                        React.createElement("div", { className: "metric metric1" },
                            React.createElement("small", null, "Active debt this month"),
                            React.createElement("strong", null, visibleCommitmentSummary.activeThisMonth),
                            React.createElement("span", null, "Accounts with unpaid instalments")),
                        React.createElement("div", { className: "metric metric2" },
                            React.createElement("small", null, "Total overall outstanding"),
                            React.createElement("strong", null, money(visibleCommitmentSummary.outstanding)),
                            React.createElement("span", null, "All remaining unpaid instalments")),
                        React.createElement("div", { className: "metric metric3" },
                            React.createElement("small", null, "Active debt overall"),
                            React.createElement("strong", null, visibleCommitmentSummary.activeOverall),
                            React.createElement("span", null, "Accounts not fully paid")),
                        React.createElement("div", { className: "metric" },
                            React.createElement("small", null, "Total paid"),
                            React.createElement("strong", null, money(visibleCommitmentSummary.totalPaid)),
                            React.createElement("span", null, "Recorded paid instalments")),
                        React.createElement("div", { className: "metric metric1" },
                            React.createElement("small", null, "Due this month"),
                            React.createElement("strong", null, money(visibleCommitmentSummary.dueThisMonth)),
                            React.createElement("span", null, "All scheduled instalments")),
                        React.createElement("div", { className: "metric commitment-overdue" },
                            React.createElement("small", null, "Overdue overall"),
                            React.createElement("strong", null, money(visibleCommitmentSummary.overdue)),
                            React.createElement("span", null, "Unpaid instalments past due"))),
                    profileFilter(),
                    React.createElement("h3", { className: "summary" }, "Coming up \u00B7 next 14 days"),
                    visibleCommitmentSummary.comingUp.length ? visibleCommitmentSummary.comingUp.slice(0, 20).map(item => React.createElement("div", { className: "billrow", key: item.id + ":" + item.number },
                        React.createElement("div", { className: "datebox" },
                            React.createElement("strong", null, item.due.slice(8, 10)),
                            React.createElement("small", null, item.due.slice(5, 7))),
                        React.createElement("div", null,
                            React.createElement("strong", null, item.provider),
                            React.createElement("small", null,
                                item.due,
                                item.isUmi ? " · Umi" : "")),
                        React.createElement("b", null, money(item.amount)),
                        React.createElement("button", { type: "button", className: "control-button", disabled: hostedReadOnly || debtBusy, onClick: () => void markAsPaid(item.id, item.number) },
                            React.createElement(Check, { size: 15 }),
                            " Mark paid")))
                        : React.createElement("p", null, "No unpaid instalments are due in the next 14 days.")),
                ready && view === "Commitments" && commitmentTab === "calendar" && React.createElement("section", { className: "panel activitypanel kach-panel commitment-calendar-panel" },
                    React.createElement("div", { className: "calendar-heading" },
                        React.createElement("button", { type: "button", className: "circle", "aria-label": "Previous month", onClick: () => {
                                const [year, month] = calendarMonth.split("-").map(Number);
                                const next = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
                                setCalendarMonth(next);
                                setSelectedDate(next + "-01");
                            } },
                            React.createElement(ChevronLeft, { size: 20 })),
                        React.createElement("h2", null, new Intl.DateTimeFormat("en-MY", { month: "long", year: "numeric", timeZone: "UTC" })
                            .format(Date.parse(calendarMonth + "-01T00:00:00Z"))),
                        React.createElement("button", { type: "button", className: "circle", "aria-label": "Next month", onClick: () => {
                                const [year, month] = calendarMonth.split("-").map(Number);
                                const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);
                                setCalendarMonth(next);
                                setSelectedDate(next + "-01");
                            } },
                            React.createElement(ChevronRight, { size: 20 }))),
                    profileFilter(),
                    React.createElement("div", { className: "commitment-calendar", role: "grid", "aria-label": "Scheduled debt instalments" },
                        ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => React.createElement("span", { className: "calendar-weekday", role: "columnheader", key: day }, day)),
                        calendarDates.map(date => {
                            const due = visibleCommitments.flatMap(record => record.schedule.filter(item => item.due === date).map(item => ({ ...item, id: record.id })));
                            const unpaid = due.filter(item => !item.paid);
                            const status = unpaid.some(item => item.due < finance.today) ? "overdue" : unpaid.length ? "unpaid" : due.length ? "paid" : "";
                            const classes = ["commitment-day", date.slice(0, 7) === calendarMonth ? "" : "outside",
                                date === finance.today ? "today" : "", date === selectedDate ? "selected" : ""].filter(Boolean).join(" ");
                            return React.createElement("button", { type: "button", role: "gridcell", key: date, className: classes, "aria-selected": date === selectedDate, "aria-label": date + (due.length ? ", " + due.length + " scheduled instalments" : ", no instalments"), onClick: () => { setSelectedDate(date); if (date.slice(0, 7) !== calendarMonth)
                                    setCalendarMonth(date.slice(0, 7)); } },
                                React.createElement("span", null, Number(date.slice(8, 10))),
                                status && React.createElement("i", { className: "calendar-dot " + status, "aria-hidden": "true" }));
                        })),
                    React.createElement("div", { className: "commitment-calendar-legend" },
                        React.createElement("span", null,
                            React.createElement("i", { className: "unpaid" }),
                            "Unpaid"),
                        React.createElement("span", null,
                            React.createElement("i", { className: "paid" }),
                            "Paid"),
                        React.createElement("span", null,
                            React.createElement("i", { className: "overdue" }),
                            "Overdue"),
                        React.createElement("span", null,
                            React.createElement("i", { className: "today" }),
                            "Today")),
                    React.createElement("section", { className: "selected-date-panel" },
                        React.createElement("div", { className: "panelhead" },
                            React.createElement("div", null,
                                React.createElement("small", null, "Selected date"),
                                React.createElement("h3", null, new Intl.DateTimeFormat("en-MY", {
                                    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
                                }).format(Date.parse(selectedDate + "T00:00:00Z")))),
                            React.createElement(CalendarDays, { size: 22, "aria-hidden": "true" })),
                        selectedInstalments.length ? selectedInstalments.map(item => React.createElement("article", { className: "transaction", key: item.debtId + ":" + item.number },
                            React.createElement("span", { className: "txicon tag" },
                                React.createElement(Tag, { size: 18, "aria-hidden": "true" })),
                            React.createElement("div", { className: "txdetails" },
                                React.createElement("strong", null, item.provider),
                                React.createElement("small", null,
                                    labels[MembershipCore.normalize(visibleCommitments.find(record=>record.id===item.debtId)?.person)]||"Permitted profile",
                                    "\u00B7 Instalment ",
                                    item.number),
                                React.createElement("span", { className: "commitment-status " + (item.paid ? "paid" : item.due < finance.today ? "overdue" : "unpaid") }, item.paid ? (item.localPaid ? "Paid locally" : "Paid") : item.due < finance.today ? "Overdue" : "Unpaid")),
                            React.createElement("b", null, money(item.amount)),
                            !item.paid && React.createElement("button", { type: "button", className: "control-button primary", disabled: hostedReadOnly || debtBusy, onClick: () => void markAsPaid(item.debtId, item.number) },
                                React.createElement(Check, { size: 15 }),
                                " Mark as paid"))) : React.createElement("p", null, "No scheduled instalments on this date."))),
                ready && view === "Commitments" && commitmentTab === "debts" && React.createElement("section", { className: "panel activitypanel kach-panel debt-cards-panel" },
                    React.createElement("div", { className: "panelhead" },
                        React.createElement("div", null,
                            React.createElement("small", { className: "eyebrow" }, "All commitments"),
                            React.createElement("h2", null,
                                "Our debts ",
                                React.createElement("span", { className: "debt-count" }, filteredDebtGroups.length)),
                            React.createElement("p", null, "Manage and filter your debt accounts.")),
                        React.createElement("button", { type: "button", className: "control-button primary", onClick: () => document.getElementById("add-debt-form")?.scrollIntoView({ behavior: "smooth" }), disabled: hostedReadOnly || !supabaseConnected },
                            React.createElement(Plus, { size: 17 }),
                            " Add new debt")),
                    commitmentError && React.createElement("p", { role: "alert", className: "kach-error" }, commitmentError),
                    !supabaseConnected && React.createElement("p", { role: "status" }, "Connect your DebtTracker account in Finance Settings to view debts and payments."),
                    React.createElement("div", { className: "commitment-filters" },
                        React.createElement("label", null,
                            React.createElement(Search, { size: 17, "aria-hidden": "true" }),
                            React.createElement("input", { "aria-label": "Search debt name or note", placeholder: "Search debt name or note\u2026", value: debtSearch, onChange: event => setDebtSearch(event.target.value) })),
                        React.createElement("label", null,
                            "Status",
                            React.createElement("select", { value: debtStatusFilter, onChange: event => setDebtStatusFilter(event.target.value) },
                                React.createElement("option", { value: "all" }, "All statuses"),
                                React.createElement("option", { value: "active" }, "Active"),
                                React.createElement("option", { value: "settled" }, "Paid"),
                                React.createElement("option", { value: "overdue" }, "Overdue"))),
                        React.createElement("label", null,
                            "Debt type",
                            React.createElement("select", { value: debtTypeFilter, onChange: event => setDebtTypeFilter(event.target.value) },
                                React.createElement("option", { value: "all" }, "All debt types"),
                                debtTypes.map(([key, label]) => React.createElement("option", { value: key, key: key }, label)))),
                        profileFilter()),
                    !hostedReadOnly && React.createElement("details", { className: "add-debt-details", id: "add-debt-form" },
                        React.createElement("summary", { className: "control-button primary" },
                            React.createElement(Plus, { size: 16 }),
                            " Add new debt"),
                        React.createElement("form", { className: "kach-inline debt-form", onSubmit: event => void addDebt(event) },
                            React.createElement("label", null,
                                "Debt name",
                                React.createElement("input", { name: "name", maxLength: 160, placeholder: "e.g. phone instalment", required: true })),
                            React.createElement("label", null,
                                "Provider",
                                React.createElement("select", { name: "debtType", defaultValue: "spaylater" }, debtTypes.map(([key, label]) => React.createElement("option", { value: key, key: key }, label)))),
                            React.createElement("label", null,
                                "Monthly amount (RM)",
                                React.createElement("input", { name: "amount", type: "number", min: "0.01", max: "999999999", step: "0.01", required: true })),
                            React.createElement("label", null,
                                "Number of months",
                                React.createElement("input", { name: "months", type: "number", min: "1", max: "600", step: "1", defaultValue: "1", required: true })),
                            React.createElement("label", null,
                                "First due date",
                                React.createElement("input", { name: "firstDueDate", type: "date", defaultValue: editingTransaction?.date?.slice(0, 10) || finance.today, required: true })),
                            React.createElement("label", null,
                                "Note",
                                React.createElement("input", { name: "note", maxLength: 500, placeholder: "Optional" })),
                            React.createElement("label", { className: "umi-checkbox" },
                                React.createElement("input", { type: "checkbox", name: "umi" }),
                                " Umi commitment"),
                            React.createElement("button", { className: "control-button primary", disabled: debtBusy || !supabaseConnected }, debtBusy ? "Saving…" : "Save debt"))),
                    React.createElement("div", { className: "potgrid debt-pots" }, filteredDebtGroups.length ? filteredDebtGroups.map(group => {
                        const instalments = group.records.flatMap(record => record.schedule.map(item => ({
                            ...item, debtId: record.id, debtName: record.name || record.provider,
                        })));
                        const unpaid = instalments.filter(item => !item.paid).sort((a, b) => a.due.localeCompare(b.due) || a.number - b.number);
                        const remaining = unpaid.reduce((total, item) => total + Math.round(item.amount * 100), 0) / 100;
                        const total = instalments.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
                        const paid = Math.max(0, total - remaining);
                        const progress = total ? Math.min(100, Math.round(paid / total * 100)) : 100;
                        const nextInstalment = unpaid[0];
                        const nextDue = nextInstalment?.due;
                        const lastDue = instalments.reduce((latest, item) => !latest || item.due > latest ? item.due : latest, undefined);
                        const activeIds = new Set(unpaid.map(item => item.debtId));
                        const monthlyAmount = group.records.filter(record => activeIds.has(record.id))
                            .reduce((sum, record) => sum + Math.round(record.monthlyAmount * 100), 0) / 100;
                        const ownerLabel = [...new Set(group.records.map(record=>labels[MembershipCore.normalize(record.person)]||"Permitted profile"))].join(" + ");
                        const names = [...new Set(group.records.map(record => record.name).filter((name) => Boolean(name)))];
                        return React.createElement("article", { className: "panel pot debt-progress-card", key: group.key },
                            React.createElement("div", { className: "potvisual", "aria-label": progress + "% of debt repaid" },
                                React.createElement("div", { className: "potfill liquid-fill", style: { height: progress + "%", background: "#65dba0" } },
                                    React.createElement("div", { className: "water-surface" }),
                                    React.createElement("div", { className: "water-shimmer" }),
                                    React.createElement("div", { className: "water-bubbles" },
                                        React.createElement("i", null),
                                        React.createElement("i", null),
                                        React.createElement("i", null))),
                                React.createElement("span", null,
                                    React.createElement(WalletCards, { "aria-hidden": "true" }))),
                            React.createElement("div", { className: "potinfo debt-progress-info" },
                                React.createElement("div", { className: "debt-card-heading" },
                                    React.createElement("div", null,
                                        React.createElement("small", null,
                                            group.records.length,
                                            " ",
                                            group.records.length === 1 ? "debt" : "debts",
                                            " \u00B7 ",
                                            ownerLabel),
                                        React.createElement("h3", null, group.provider)),
                                    React.createElement("span", { className: "commitment-status " + (unpaid.length ? nextDue && nextDue < finance.today ? "overdue" : "unpaid" : "paid") }, unpaid.length ? nextDue && nextDue < finance.today ? "Overdue" : "Active" : "Paid")),
                                names.length > 0 && React.createElement("small", { className: "debt-group-names" }, names.join(" · ")),
                                React.createElement("p", { className: "debt-paid-amount" },
                                    money(paid),
                                    " ",
                                    React.createElement("small", null,
                                        "of ",
                                        money(total),
                                        " repaid")),
                                React.createElement("p", null,
                                    progress,
                                    "% complete \u00B7 ",
                                    money(remaining),
                                    " remaining"),
                                React.createElement("div", { className: "debt-progress-track", role: "progressbar", "aria-label": group.provider + " repayment progress", "aria-valuenow": progress, "aria-valuemin": 0, "aria-valuemax": 100 },
                                    React.createElement("span", { style: { width: progress + "%" } })),
                                React.createElement("div", { className: "debt-dates" },
                                    React.createElement("span", null,
                                        "Last due date ",
                                        React.createElement("strong", null, lastDue ?? "—")),
                                    nextDue && React.createElement("span", null,
                                        "Next due ",
                                        React.createElement("strong", null, nextDue)),
                                    React.createElement("span", null,
                                        "Monthly ",
                                        React.createElement("strong", null, money(monthlyAmount)))),
                                group.records.some(record => record.note) && React.createElement("small", null, [...new Set(group.records.map(record => record.note).filter((note) => Boolean(note)))].join(" · ")),
                                nextInstalment && React.createElement("button", { type: "button", className: "control-button primary", disabled: hostedReadOnly || debtBusy, onClick: () => void markAsPaid(nextInstalment.debtId, nextInstalment.number) },
                                    React.createElement(Check, { size: 15 }),
                                    " Mark next instalment paid")));
                    }) : React.createElement("p", { className: "summary" }, "No debts match these filters."))),
                ready && view === "Commitments" && commitmentTab === "history" && React.createElement("section", { className: "panel activitypanel kach-panel" },
                    React.createElement("div", { className: "panelhead" },
                        React.createElement("div", null,
                            React.createElement("small", { className: "eyebrow" }, "Activity log"),
                            React.createElement("h2", null, "Debt history"),
                            React.createElement("p", null, "Latest available entries for debts you can access.")),
                        React.createElement(CircleCheck, { size: 23, "aria-hidden": "true" })),
                    visibleHistory.length ? React.createElement("div",{className:"commitment-history"},visibleHistory.map(item=>React.createElement("article",{className:"transaction",key:item.id},React.createElement("div",{className:"txdetails"},React.createElement("strong",null,item.debtName),React.createElement("small",null,item.action.replaceAll("_"," ") + " · " + new Date(item.occurredAt).toLocaleString("en-MY",{timeZone:"Asia/Kuala_Lumpur"})))))) : React.createElement("p",null,bundle.activity===null?"History could not be verified.":"No matching history entries.")),
                ready && bundle.rows !== null && view === "Insights" && React.createElement(React.Fragment, null,
                    React.createElement("div", { className: "metrics insight-metrics" },
                        React.createElement("div", { className: "metric metric1" },
                            React.createElement("small", null, "Average in per month"),
                            React.createElement("strong", null, money(averageIncome)),
                            React.createElement("span", null, "Based on months with transactions")),
                        React.createElement("div", { className: "metric" },
                            React.createElement("small", null, "Average out per month"),
                            React.createElement("strong", null, money(averageSpending)),
                            React.createElement("span", null, "Expenses and repayments")),
                        React.createElement("div", { className: "metric metric2" },
                            React.createElement("small", null, "Kept each month"),
                            React.createElement("strong", null, averageIncome ? Math.round((averageIncome - averageSpending) / averageIncome * 100) + "%" : "—"),
                            React.createElement("span", null,
                                money(averageIncome - averageSpending),
                                " average net")),
                        React.createElement("div", { className: "metric metric3" },
                            React.createElement("small", null, "Best recorded month"),
                            React.createElement("strong", null, bestMonth ? new Intl.DateTimeFormat("en-MY", { month: "short", timeZone: "UTC" })
                                .format(Date.parse(bestMonth.key + "-01T00:00:00Z")) : "—"),
                            React.createElement("span", null, bestMonth ? money(bestMonth.income - bestMonth.spending) + " kept" : "Add transactions to see a trend"))),
                    React.createElement("div", { className: "insights-charts" },
                        React.createElement(CashFlowChart, { finance: finance }),
                        React.createElement("section", { className: "panel balance-insight-panel" },
                            React.createElement("div", { className: "panelhead" },
                                React.createElement("div", null,
                                    React.createElement("h3", null, "Balance over time"),
                                    React.createElement("p", null, "Active accounts at the end of each day"))),
                            React.createElement(BalanceLine, { finance: finance, balance: totalBalance })),
                        React.createElement(SpendingPanel, { finance: finance }))),
                ready && bundle.rows !== null && view === "Budgets" && React.createElement("div", { className: "metrics" }, [
                    ["Spent this month", finance.spending, "Recorded expenses"],
                    ["Monthly budget", finance.budgets.reduce((total, budget) => total + budget.amount, 0), "Current budget limits"],
                    ["Daily remaining", finance.dailyBudgetRemaining,
                        finance.dailyBudget === null ? "No daily limit recorded" : "Resets each day · may go below zero"],
                    ["Safe to spend", finance.safeToSpend, "Today"],
                ].map(([label, value, note], index) => React.createElement("div", { className: "metric metric" + index, key: label },
                    React.createElement("small", null, label),
                    React.createElement("strong", null,
                        React.createElement(AnimatedValue, { value: value === null ? "Not recorded" : money(Number(value)) })),
                    React.createElement("span", null, note)))),
                ready && bundle.rows !== null && (view === "Budgets" || view === "Goals") && React.createElement(React.Fragment, null,
                    React.createElement("section", { className: "panel kach-panel" },
                        React.createElement("h2", null, view === "Budgets" ? "Monthly budgets" : "Savings goals"),
                        !hostedReadOnly && view === "Budgets" && React.createElement("form", { className: "kach-inline daily-budget-form", onSubmit: saveDailyBudget },
                            React.createElement("label", null,
                                "Daily spending limit (RM)",
                                React.createElement("input", { key: finance.dailyBudget ?? "unset", name: "dailyLimit", type: "number", min: "0.01", max: "999999999", step: "0.01", defaultValue: finance.dailyBudget ?? "", required: true })),
                            React.createElement("button", { className: "control-button primary", disabled: busy }, "Update spending limit"),
                            React.createElement("p", null, "Set once. Your limit stays saved until you change it. Only daily spending calculations reset at midnight.")),
                        finance.dailyBudget !== null && (React.createElement("div", { style: {
                                padding: "20px",
                                margin: "16px 0",
                                border: "1px solid rgba(105,220,160,0.3)",
                                borderRadius: "16px",
                                background: "rgba(105,220,160,0.06)"
                            } },
                            React.createElement("h3", null, "Remaining spending today"),
                            React.createElement("strong", { style: {
                                    display: "block",
                                    fontSize: "32px",
                                    margin: "12px 0",
                                    color: (finance.dailyBudgetRemaining ?? 0) < 0
                                        ? "#ff9b87" : "#69dca0"
                                } },
                                React.createElement(AnimatedValue, { value: money(finance.dailyBudgetRemaining ?? 0) })),
                            React.createElement("div", { style: {
                                    display: "flex",
                                    gap: "30px",
                                    flexWrap: "wrap",
                                    marginBottom: "15px"
                                } },
                                React.createElement("div", null,
                                    React.createElement("small", null, "Daily limit"),
                                    React.createElement("h3", null, money(finance.dailyBudget))),
                                React.createElement("div", null,
                                    React.createElement("small", null, "Spent today"),
                                    React.createElement("h3", null, money(finance.spentToday)))),
                            React.createElement("div", { style: {
                                    height: "10px",
                                    borderRadius: "20px",
                                    background: "rgba(255,255,255,0.1)",
                                    overflow: "hidden"
                                } },
                                React.createElement("div", { style: {
                                        height: "100%",
                                        borderRadius: "20px",
                                        background: "#69dca0",
                                        transition: "width 0.6s ease",
                                        width: Math.max(0, Math.min(100, (finance.dailyBudgetRemaining ?? 0)
                                            / Math.max(finance.dailyBudget, 0.01)
                                            * 100)) + "%"
                                    } })),
                            React.createElement("p", { style: { marginTop: "12px" } },
                                Math.max(0, Math.min(100, Math.round((finance.dailyBudgetRemaining ?? 0)
                                    / Math.max(finance.dailyBudget, 0.01)
                                    * 100))),
                                "% of daily allowance remaining"),
                            React.createElement("small", null, "Your limit stays saved. Daily spending calculations reset at midnight."))),
                        !hostedReadOnly && React.createElement("form", { className: "kach-inline", key: view, onSubmit: event => savePlan(event, view === "Budgets" ? "Budget" : "Savings goal") },
                            React.createElement("label", null,
                                view === "Budgets" ? "Budget category" : "Goal name",
                                React.createElement("input", { name: "title", maxLength: 120, required: true })),
                            React.createElement("label", null,
                                view === "Budgets" ? "Limit (RM)" : "Target (RM)",
                                React.createElement("input", { name: "amount", min: "0.01", max: "999999999", type: "number", step: "0.01", required: true })),
                            view === "Goals" && React.createElement(React.Fragment, null,
                                React.createElement("label", null,
                                    "Saved (RM)",
                                    React.createElement("input", { name: "saved", min: "0", max: "999999999", type: "number", step: "0.01", defaultValue: "0" })),
                                React.createElement("label", null,
                                    "Due date",
                                    React.createElement("input", { name: "dueDate", type: "date" })),
                                React.createElement("label", null,
                                    "Monthly saving target (RM)",
                                    React.createElement("input", { name: "monthlyContribution", min: "0", max: "999999999", type: "number", step: "0.01", defaultValue: "0" }))),
                            React.createElement("button", { className: "control-button primary", disabled: busy }, view === "Budgets" ? "Save budget" : "Save goal")),
                        view === "Budgets" && finance.budgets.map(row => {
                            const progress = finance.categories.find(category => category.label.toLowerCase() === (row.category || row.title).toLowerCase())?.amount ?? 0;
                            const remaining = row.amount - progress;
                            const overBudget = remaining < 0;
                            return React.createElement("div", { className: "category-budget-row", key: row.id },
                                React.createElement("span", { className: "categoryicon" },
                                    React.createElement(CategoryIcon, { category: row.category || row.title })),
                                React.createElement("div", { className: "category-budget-content" },
                                    React.createElement("div", null,
                                        React.createElement("strong", null, row.title),
                                        React.createElement("span", { className: overBudget ? "budget-negative" : "" },
                                            money(progress),
                                            " / ",
                                            money(row.amount),
                                            " \u00B7 ",
                                            money(remaining),
                                            " ",
                                            overBudget ? "over" : "left")),
                                    React.createElement("button", { type: "button", className: "control-button", disabled: busy, onClick: () => deleteLedgerItem(row) }, "Delete budget"),
                                    React.createElement("progress", { className: overBudget ? "over-budget" : "", "aria-label": row.title + " budget progress", value: Math.min(progress, row.amount), max: Math.max(1, row.amount) })));
                        }),
                        view === "Budgets" && React.createElement("div", { className: "budget-category-chart" },
                            React.createElement("div", { className: "panelhead" },
                                React.createElement("div", null,
                                    React.createElement("h3", null, "Where your money went"),
                                    React.createElement("p", null, "Category totals this month"))),
                            React.createElement("div", { className: "stackbar" }, finance.categories.map((category, index) => React.createElement("span", { key: category.label, title: category.label + " · " + money(category.amount), style: { width: category.amount / (finance.spending || 1) * 100 + "%", background: chartColors[index % chartColors.length] } }))),
                            finance.categories.length ? finance.categories.map((category, index) => React.createElement("div", { className: "categoryrow", key: category.label },
                                React.createElement("span", { className: "categoryicon", style: { color: chartColors[index % chartColors.length] } },
                                    React.createElement(CategoryIcon, { category: category.label })),
                                React.createElement("strong", null, category.label),
                                React.createElement("small", null,
                                    Math.round(category.amount / (finance.spending || 1) * 100),
                                    "%"),
                                React.createElement("b", null, money(category.amount)))) : React.createElement("p", { className: "muted" }, "Add an expense to start your category chart."))),
                    view === "Goals" && React.createElement("div", { className: "potgrid" }, finance.goals.map(goal => {
                        const saved = goal.savedAmount ?? 0;
                        const progress = Math.min(100, Math.round(saved / Math.max(.01, goal.amount) * 100));
                        return React.createElement("section", { className: "panel pot", key: goal.id },
                            React.createElement("div", { className: "potvisual" },
                                React.createElement("div", { className: "potfill liquid-fill", style: { height: progress + "%", background: "#65dba0" } },
                                    React.createElement("div", { className: "water-surface" }),
                                    React.createElement("div", { className: "water-shimmer" }),
                                    React.createElement("div", { className: "water-bubbles" },
                                        React.createElement("i", null),
                                        React.createElement("i", null),
                                        React.createElement("i", null))),
                                React.createElement("span", null,
                                    React.createElement(Shield, null))),
                            React.createElement("div", { className: "potinfo goal-info" },
                                React.createElement("h3", null, goal.title),
                                React.createElement("h2", null,
                                    React.createElement(AnimatedValue, { value: money(saved) }),
                                    " ",
                                    React.createElement("small", null,
                                        "of ",
                                        money(goal.amount))),
                                React.createElement("p", null,
                                    progress,
                                    "% saved \u00B7 ",
                                    money(Math.max(0, goal.amount - saved)),
                                    " remaining"),
                                React.createElement("p", null, goal.date ? "Due " + goal.date : "No due date set"),
                                React.createElement("div", { className: "goal-autosave" },
                                    React.createElement("span", null, "Monthly saving target"),
                                    React.createElement("button", { type: "button", className: "smallbutton", "aria-label": "Decrease monthly saving target for " + goal.title, onClick: () => changeMonthlyContribution(goal, -10), disabled: busy }, "\u2212"),
                                    React.createElement("strong", null, money(goal.monthlyContribution ?? 0)),
                                    React.createElement("button", { type: "button", className: "smallbutton", "aria-label": "Increase monthly saving target for " + goal.title, onClick: () => changeMonthlyContribution(goal, 10), disabled: busy }, "+")),
                                React.createElement("div", { className: "goal-actions" },
                                    React.createElement("label", null,
                                        "Amount (RM)",
                                        React.createElement("input", { type: "number", min: "0.01", max: "999999999", step: "0.01", placeholder: String(goal.monthlyContribution ?? 0), value: goalAmounts[goal.id] ?? "", onChange: event => setGoalAmounts(previous => ({ ...previous, [goal.id]: event.target.value })) })),
                                    React.createElement("label", null,
                                        "Account",
                                        React.createElement("select", { value: goalAccounts[goal.id] ?? wallets[0], onChange: event => setGoalAccounts(previous => ({ ...previous, [goal.id]: event.target.value })) },
                                            React.createElement(WalletOptions, null))),
                                    React.createElement("button", { type: "button", className: "control-button primary", disabled: busy, onClick: () => adjustGoal(goal, "in") },
                                        React.createElement(Plus, { size: 15 }),
                                        " Add money"),
                                    React.createElement("button", { type: "button", className: "control-button", disabled: busy || saved <= 0, onClick: () => adjustGoal(goal, "out") }, "\u2212 Take out")),
                                React.createElement("button", { type: "button", className: "control-button", disabled: busy, onClick: () => deleteLedgerItem(goal) }, "Delete goal"),
                                React.createElement("details", { className: "goal-edit" },
                                    React.createElement("summary", { className: "control-button" }, "Edit target or due date"),
                                    React.createElement("form", { className: "kach-inline", onSubmit: event => updateGoal(event, goal) },
                                        React.createElement("label", null,
                                            "Target (RM)",
                                            React.createElement("input", { name: "amount", type: "number", min: "0.01", max: "999999999", step: "0.01", defaultValue: goal.amount, required: true })),
                                        React.createElement("label", null,
                                            "Due date",
                                            React.createElement("input", { name: "dueDate", type: "date", defaultValue: goal.date || "" })),
                                        React.createElement("label", null,
                                            "Monthly target (RM)",
                                            React.createElement("input", { name: "monthlyContribution", type: "number", min: "0", max: "999999999", step: "0.01", defaultValue: goal.monthlyContribution ?? 0, required: true })),
                                        React.createElement("button", { className: "control-button primary", disabled: busy }, "Save goal")))));
                    }))),
                view === "Settings" && React.createElement("section",{className:"panel kach-panel"},React.createElement("h2",null,"Ka-Ching account"),React.createElement("p",null,"Your existing finance records are read-only here."),profileFilter(),React.createElement("p",null,activeProfile?(bundle.scope.manageable.includes(activeProfile)?"This profile has management permission. Editing legacy records stays disabled.":"Your access to this profile is view-only."):"Switching profile filters debts, payments and history. Your wallet ledger stays personal."),React.createElement("label",{className:"kc-toggle"},React.createElement("input",{type:"checkbox",checked:animation,onChange:changeMotion}),"Animations"),settingsNote&&React.createElement("p",{role:"status"},settingsNote),React.createElement("div",{className:"kach-inline"},React.createElement("button",{type:"button",className:"control-button",onClick:()=>refresh()},"Refresh records"),React.createElement("button",{type:"button",className:"control-button",onClick:signOut},"Sign out"))))),
        React.createElement("dialog", { ref: dialog, className: "kach-dialog panel", "aria-labelledby": "kach-dialog-title", onClose: () => { setEditingTransaction(null); setAddOpen(false); }, onCancel: event => { if (busy)
                event.preventDefault(); } },
            React.createElement("div", { className: "kach-dialog-header" },
                React.createElement("h2", { id: "kach-dialog-title" }, editingTransaction ? "Edit transaction" : "Add transaction"),
                React.createElement("button", { type: "button", className: "control-button", "aria-label": "Close transaction form", disabled: busy, onClick: () => setAddOpen(false) },
                    React.createElement(X, { size: 18 }))),
            React.createElement("form", { className: "kach-form", key: editingTransaction?.id ?? "new", onSubmit: addTransaction },
                React.createElement("label", null,
                    "Direction",
                    React.createElement("select", { name: "direction", defaultValue: editingTransaction?.kind === "Income" ? "in" : "out" },
                        React.createElement("option", { value: "out" }, "Out \u00B7 Expense"),
                        React.createElement("option", { value: "in" }, "In \u00B7 Income"))),
                React.createElement("label", null,
                    "Amount (RM)",
                    React.createElement("input", { name: "amount", type: "number", min: "0.01", max: "999999999", step: "0.01", defaultValue: editingTransaction?.amount, required: true, autoFocus: true })),
                React.createElement("label", null,
                    "Merchant or note",
                    React.createElement("input", { name: "merchant", maxLength: 160, defaultValue: editingTransaction?.title, required: true })),
                React.createElement("label", null,
                    "Category",
                    React.createElement("input", { name: "category", list: "kach-categories", maxLength: 60, defaultValue: editingTransaction?.category }),
                    React.createElement("datalist", { id: "kach-categories" }, categories.map(category => React.createElement("option", { key: category }, category)))),
                React.createElement("label", null,
                    "Account or wallet",
                    React.createElement("select", { name: "wallet", defaultValue: editingTransaction?.account },
                        React.createElement(WalletOptions, null))),
                React.createElement("label", null,
                    "Date",
                    React.createElement("input", { type: "date", name: "date", key: finance.today, defaultValue: finance.today, required: true })),
                React.createElement("label", { className: "kach-wide" },
                    "Notes",
                    React.createElement("input", { name: "notes", maxLength: 500, defaultValue: editingTransaction?.notes })),
                error && addOpen && React.createElement("p", { role: "alert", className: "kach-error kach-wide" }, error),
                React.createElement("button", { className: "control-button primary kach-wide", disabled: !ready || busy }, busy ? "Saving…" : "Save transaction"))));
}
function ToBuy({identity}) {
 const h=React.createElement, key='ka-ching-v2:to-buy:'+identity;
 const [items,setItems]=useState(()=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}});
 const [edit,setEdit]=useState(null), [name,N]=useState(''), [price,P]=useState(''), [priority,Q]=useState('Medium'), [warning,W]=useState('');
 function save(next){setItems(next);try{localStorage.setItem(key,JSON.stringify(next));W('')}catch{W('Browser storage unavailable; changes may be lost on refresh.')}}
 function reset(){setEdit(null);N('');P('');Q('Medium')}
 function submit(e){e.preventDefault();if(!name.trim()||price===''||!Number.isFinite(Number(price))||Number(price)<0)return;const item={id:edit||Date.now().toString()+Math.random(),name:name.trim(),price:Math.round(Number(price)*100)/100,priority,done:items.find(i=>i.id===edit)?.done||false};save(edit?items.map(i=>i.id===edit?item:i):[...items,item]);reset()}
 const rank={High:0,Medium:1,Low:2}, sorted=items.slice().sort((a,b)=>rank[a.priority]-rank[b.priority]), pending=sorted.filter(i=>!i.done), done=sorted.filter(i=>i.done), rm=n=>'RM '+n.toFixed(2), total=a=>rm(a.reduce((s,i)=>s+i.price,0));
 const button=(label,fn)=>h('button',{type:'button',className:'control-button',onClick:fn},label);
 function rows(list){return list.length?list.map(i=>h('div',{className:'buy-row',key:i.id},h('input',{type:'checkbox',checked:i.done,'aria-label':(i.done?'Restore ':'Mark purchased ')+i.name,onChange:()=>save(items.map(x=>x.id===i.id?{...x,done:!x.done}:x))}),h('div',{className:'buy-name'},h('strong',{style:{textDecoration:i.done?'line-through':'none'}},i.name),h('small',{className:'buy-priority '+i.priority.toLowerCase()},i.priority+' priority')),h('strong',null,rm(i.price)),h('div',{className:'buy-actions'},button('Edit',()=>{setEdit(i.id);N(i.name);P(String(i.price));Q(i.priority)}),button('Delete',()=>{if(confirm('Delete '+i.name+'?')){save(items.filter(x=>x.id!==i.id));if(edit===i.id)reset()}})))):h('p',{className:'buy-empty'},'No items yet.');}
 return h('div',{className:'buy-wrap'},h('div',{className:'buy-summary'},h('section',{className:'panel'},h('small',null,'Remaining · '+pending.length+' items'),h('h2',null,total(pending))),h('section',{className:'panel'},h('small',null,'Purchased · '+done.length+' items'),h('h2',null,total(done)))),h('section',{className:'panel'},h('h2',null,edit?'Edit item':'Add something to buy'),h('form',{className:'buy-form',onSubmit:submit},h('label',null,'Item name',h('input',{required:true,maxLength:150,value:name,onChange:e=>N(e.target.value),placeholder:'e.g. New headphones'})),h('label',null,'Price (RM)',h('input',{required:true,type:'number',min:0,step:'.01',value:price,onChange:e=>P(e.target.value),placeholder:'0.00'})),h('label',null,'Priority',h('select',{value:priority,onChange:e=>Q(e.target.value)},['High','Medium','Low'].map(v=>h('option',{key:v},v)))),h('button',{className:'control-button primary',type:'submit'},edit?'Save changes':'+ Add item'),edit&&button('Cancel',reset)),warning&&h('p',{role:'alert'},warning)),h('section',{className:'panel'},h('h2',null,'To Buy · '+pending.length),h('p',{className:'buy-empty'},'Sorted by priority · High → Medium → Low'),rows(pending)),h('section',{className:'panel'},h('h2',null,'Done · '+done.length),rows(done)),h('small',null,'Saved on this browser only. Purchases do not automatically create finance transactions.'));
}

function Preview({bundle,refresh,signOut}) {
 const [view,setView]=useState('Overview'),[addOpen,setAddOpen]=useState(false),[more,setMore]=useState(false);
 const h=React.createElement;
 const icons={Overview:Home,Wallets:WalletCards,Payments:ReceiptText,Commitments:CalendarDays,Insights:FolderKanban,Budgets:Tag,Goals:Gift,'To Buy':ShoppingBag,Settings:Shield};
 const primary=['Overview','Wallets','Payments','Commitments'], secondary=financeViews.filter(v=>!primary.includes(v));
 const navigate=v=>{setView(v);setMore(false);window.scrollTo(0,0)};
 const navButton=(v,short=false)=>h('button',{key:v,type:'button',className:view===v?'active':'','aria-current':view===v?'page':undefined,onClick:()=>navigate(v)},h(icons[v],{size:22,'aria-hidden':true}),h('span',null,short&&v==='Overview'?'Home':v));
 return h('div',{className:'adaptive-shell'},
 h('nav',{className:'adaptive-nav nav-desktop','aria-label':'Finance navigation'},h('div',{className:'nav-brand'},'Ka-Ching'),financeViews.map(v=>navButton(v))),
 h('main',{className:'adaptive-content'},h(LocalFinanceWorkspace,{view,setView:navigate,addOpen,setAddOpen,bundle,refresh,signOut,hostedReadOnly:true})),
 more&&h('button',{className:'nav-shade',type:'button','aria-label':'Close more menu',onClick:()=>setMore(false)}),
 more&&h('nav',{className:'nav-more-panel','aria-label':'More finance sections'},secondary.map(v=>navButton(v))),
 h('nav',{className:'adaptive-nav nav-mobile','aria-label':'Mobile finance navigation'},primary.map(v=>navButton(v,true)),h('button',{type:'button',className:more||secondary.includes(view)?'active':'','aria-expanded':more,onClick:()=>setMore(!more)},h('svg',{width:24,height:24,viewBox:'0 0 24 24',fill:'currentColor','aria-hidden':true},[5,12,19].map(x=>h('circle',{key:x,cx:x,cy:12,r:1.8}))),h('span',null,'More'))));
}
mountKaChing(Preview);
