const params = new URLSearchParams(location.search);
const tool = params.get('tool') || 'tools';
const names: Record<string, string> = {
  resize: 'Image resize', compress: 'Image compress', ocr: 'OCR text extractor',
  qr: 'QR tools', tools: 'Screenly tools',
};
const title = document.querySelector('#title');
const description = document.querySelector('#description');
if (title) title.textContent = names[tool] || 'Screenly tools';
if (description && (tool === 'ocr' || tool === 'qr')) {
  description.textContent = 'Open a captured image in the local workspace to continue.';
}
document.querySelector<HTMLButtonElement>('#open')?.addEventListener('click', () => {
  const value = document.querySelector<HTMLInputElement>('#url')?.value.trim();
  const query = value ? `?category=images&url=${encodeURIComponent(value)}` : '?category=images';
  chrome.tabs.create({ url: chrome.runtime.getURL(`src/convert/convert.html${query}`) });
});
