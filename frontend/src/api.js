const KEY = 'factoryiq.session';
export function getToken() {
  return localStorage.getItem(KEY);
}
export function setToken(token) { token ? localStorage.setItem(KEY, token) : localStorage.removeItem(KEY); }
export async function api(path, options = {}) {
  const headers = { ...options.headers };
  if (getToken()) headers.Authorization = 'Bearer ' + getToken();
  if (options.body !== undefined && !(options.body instanceof FormData)) { headers['Content-Type'] = 'application/json'; options = { ...options, body: JSON.stringify(options.body) }; }
  const response = await fetch('/api' + path, { ...options, headers });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed (' + response.status + ')' }));
    if (response.status === 401 && path !== '/auth/login') { setToken(null); window.dispatchEvent(new Event('factoryiq:logout')); }
    throw new Error(error.message || 'Request failed.');
  }
  return options.blob ? response.blob() : response.json();
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportRows(type, filename, columns, records) {
  const data = records.map(r => columns.map(c => String(r[c.key] ?? '')));
  const headers = columns.map(c => c.label);
  if (type === 'csv') {
    const quote = value => '"' + String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""') + '"';
    download(new Blob([[headers, ...data].map(row => row.map(quote).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), filename + '.csv');
  } else if (type === 'xlsx') {
    const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...data]), 'Records'); XLSX.writeFile(wb, filename + '.xlsx');
  } else {
    const { jsPDF } = await import('jspdf'); const { default: autoTable } = await import('jspdf-autotable');
    const doc = new jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait' }); doc.setFontSize(16); doc.text('FactoryIQ | ' + filename, 14, 16);
    doc.setFontSize(9); doc.text('Generated ' + new Date().toLocaleString(), 14, 23);
    autoTable(doc, { head: [headers], body: data, startY: 29, styles: { fontSize: 8, overflow: 'linebreak' }, headStyles: { fillColor: [19, 65, 98] } }); doc.save(filename + '.pdf');
  }
}
