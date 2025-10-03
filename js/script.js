// Format Rupiah
const fmtIDR = (n) =>
new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
}).format(Math.round(n || 0));

// Parse "YYYY-MM-DD"
const parseYMD = (s) => {
const [y, m, d] = (s || "").split("-").map(Number);
return new Date(y, (m || 1) - 1, d || 1);
};

// Format tanggal lokal "YYYY-MM-DD"
const ymdLocal = (d) => {
const yyyy = d.getFullYear();
const mm = String(d.getMonth() + 1).padStart(2, "0");
const dd = String(d.getDate()).padStart(2, "0");
return `${yyyy}-${mm}-${dd}`;
};

// Tambah bulan
const addMonths = (date, months) => {
const d = new Date(date);
const day = d.getDate();
d.setMonth(d.getMonth() + months);
if (d.getDate() !== day) d.setDate(0);
return d;
};

// Selisih hari (floor)
const diffDays = (a, b) => Math.floor((b - a) / (1000 * 60 * 60 * 24));

// Bunga berdasarkan tenor
function bungaByTenor(m) {
if (m <= 12) return { rate: 0.12, label: "≤12 bln = 12%" };
if (m <= 24) return { rate: 0.14, label: "13–24 bln = 14%" };
return { rate: 0.165, label: ">24 bln = 16,5%" };
}

// Tabel kontrak singkat
function updateContractData() {
const contractNo = document.getElementById("contractNo").value.trim() || "-";
const client = document.getElementById("clientName").value.trim() || "-";
const otr = +document.getElementById("carPrice").value || 0;
document.getElementById("contractDataBody").innerHTML = `
    <tr class="bg-white">
    <td class="py-3 px-4 border-b">${contractNo}</td>
    <td class="py-3 px-4 border-b">${client}</td>
    <td class="py-3 px-4 border-b mono">${fmtIDR(otr)}</td>
    </tr>
`;
}

function showContractData() {
document.getElementById("contractDataSection").classList.remove("hidden");
}

// State jadwal
let schedule = []; // { no, due: Date, pay }

// Bangun pokok, bunga, cicilan, jadwal
function buildAll() {
const contractNo = document.getElementById("contractNo").value.trim() || "-";
const client = document.getElementById("clientName").value.trim() || "-";
const otr = +document.getElementById("carPrice").value || 0;
const dpPct = (+document.getElementById("downPayment").value || 0) / 100;
const tenor = Math.max(1, +document.getElementById("tenorMonths").value || 1);
const firstDueStr = document.getElementById("firstDue").value || "2024-01-25";

updateContractData();
showContractData();

const dpAmt = otr * dpPct;
const principal = Math.max(0, otr - dpAmt);
if (principal <= 0) {
    alert("Pokok tidak valid. Periksa OTR/DP.");
    return;
}

const { rate, label } = bungaByTenor(tenor);
const pay = (principal + principal * rate) / tenor;

// Ringkas kanan
document.getElementById("rOtr").textContent = fmtIDR(otr);
document.getElementById("rDp").textContent = `${fmtIDR(dpAmt)} (${(
    dpPct * 100
).toFixed(2)}%)`;
document.getElementById("rPrincipal").textContent = fmtIDR(principal);
document.getElementById("rTenor").textContent = `${tenor} bulan`;
document.getElementById("rRate").textContent =
    (rate * 100).toFixed(2).replace(".", ",") + "%";
const badge = document.getElementById("rBucket");
badge.textContent = label;
badge.classList.remove("hidden");
document.getElementById("rPay").textContent = fmtIDR(pay);

// Jadwal
const firstDue = parseYMD(firstDueStr);
const tbody = document.getElementById("scheduleBody");
tbody.innerHTML = "";
schedule = [];

for (let i = 1; i <= tenor; i++) {
    const due = i === 1 ? new Date(firstDue) : addMonths(firstDue, i - 1);
    schedule.push({ no: i, due, pay });
    const tr = document.createElement("tr");
    tr.className = i % 2 === 0 ? "bg-gray-50" : "bg-white";
    tr.innerHTML = `
    <td class="py-3 px-4 border-b">${contractNo}</td>
    <td class="py-3 px-4 border-b">${client}</td>
    <td class="py-3 px-4 border-b mono">${i}</td>
    <td class="py-3 px-4 border-b mono">${fmtIDR(pay)}</td>
    <td class="py-3 px-4 border-b mono">${ymdLocal(due)}</td>
    `;
    tbody.appendChild(tr);
}

// Refresh bagian lain
recalcTotalDue();
calcFine();
}

// Total due ≤ As Of
function recalcTotalDue() {
if (!schedule.length) return;
const asOfStr = document.getElementById("asOfForDue").value;
const asOf = parseYMD(asOfStr);
const contractNo = document.getElementById("contractNo").value.trim() || "-";
const client = document.getElementById("clientName").value.trim() || "-";

const dueRows = schedule.filter((r) => r.due <= asOf);
const totalDue = dueRows.reduce((s, r) => s + r.pay, 0);

document.getElementById("outDueContract").textContent = contractNo;
document.getElementById("outDueClient").textContent = client;
document.getElementById("outTotalDue").textContent = fmtIDR(totalDue);
document.getElementById(
    "outDueNote"
).textContent = `${dueRows.length} angsuran due s.d. ${asOfStr}.`;
}

// Denda per angsuran telat
function calcFine() {
if (!schedule.length) return;
const asOfStr = document.getElementById("asOf").value;
const paidUntil = +document.getElementById("paidUntil").value || 0;
const finePct = (+document.getElementById("finePct").value || 0) / 100; // 0.1 → 0.001
const asOf = parseYMD(asOfStr);

const contractNo = document.getElementById("contractNo").value.trim() || "-";
const client = document.getElementById("clientName").value.trim() || "-";

const fineBody = document.getElementById("fineBody");
fineBody.innerHTML = "";
let totalFine = 0;

const overdue = schedule.filter((r) => r.no > paidUntil && r.due <= asOf);

overdue.forEach((r, idx) => {
    const daysLate = Math.max(0, diffDays(r.due, asOf));
    const fine = r.pay * finePct * daysLate;
    totalFine += fine;
    const tr = document.createElement("tr");
    tr.className = idx % 2 === 0 ? "bg-white" : "bg-gray-50";
    tr.innerHTML = `
    <td class="py-3 px-4 border-b">${contractNo}</td>
    <td class="py-3 px-4 border-b">${client}</td>
    <td class="py-3 px-4 border-b mono">${r.no}</td>
    <td class="py-3 px-4 border-b mono">${daysLate} hari</td>
    <td class="py-3 px-4 border-b mono">${fmtIDR(fine)}</td>
    `;
    fineBody.appendChild(tr);
});

document.getElementById("totalFine").textContent = fmtIDR(totalFine);
document.getElementById("fineNote").textContent = `${
    overdue.length
} angsuran telat s.d. ${asOfStr}. Denda/hari = ${(finePct * 100).toFixed(
    4
)}% dari cicilan.`;
}

// Init
document.addEventListener("DOMContentLoaded", () => {
// Tab
document.querySelectorAll(".tab-button").forEach((btn) => {
    btn.addEventListener("click", () => {
    const id = btn.dataset.tab;
    document
        .querySelectorAll(".tab-button")
        .forEach((b) => b.classList.remove("active"));
    document
        .querySelectorAll(".tab-content")
        .forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(id).classList.add("active");
    });
});

// Sinkron As Of global
const globalAsOf = document.getElementById("globalAsOf");
const asOfForDue = document.getElementById("asOfForDue");
const asOfFine = document.getElementById("asOf");
const syncAsOf = () => {
    asOfForDue.value = globalAsOf.value;
    asOfFine.value = globalAsOf.value;
    recalcTotalDue();
    calcFine();
};
globalAsOf.addEventListener("change", syncAsOf);
document.getElementById("btnToday").addEventListener("click", () => {
    globalAsOf.value = ymdLocal(new Date());
    syncAsOf();
});

// Tombol manual
document.getElementById("calcBtn").addEventListener("click", buildAll);
document
    .getElementById("recalcDueBtn")
    .addEventListener("click", recalcTotalDue);
document.getElementById("calcFineBtn").addEventListener("click", calcFine);

// Nilai awal (sesuai soal)
document.getElementById("contractNo").value = "AGR00001";
document.getElementById("clientName").value = "SUGUS";
document.getElementById("carPrice").value = "240000000";
document.getElementById("downPayment").value = "20";
document.getElementById("tenorMonths").value = "18";
document.getElementById("firstDue").value = "2024-01-25";
document.getElementById("globalAsOf").value = "2024-08-14";
document.getElementById("paidUntil").value = "5";

// Sinkron & autoload
syncAsOf();
buildAll();
});
