(function (root) {
  function show({ container, message, title, send }) {
    let box = document.getElementById('whatsapp-output');
    if (!box) {
      box = document.createElement('div');
      box.id = 'whatsapp-output';
      box.className = 'mt-4 p-4 bg-gray-50 rounded-md border';
      container.appendChild(box);
    }

    const label = document.createElement('label');
    label.htmlFor = 'whatsapp-message';
    label.className = 'block font-bold text-gray-800 mb-2';
    label.textContent = title;
    const input = document.createElement('textarea');
    input.id = 'whatsapp-message';
    input.rows = 7;
    input.className = 'w-full bg-white p-3 rounded border text-sm mb-3';
    input.value = message;
    const link = document.createElement('a');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'bg-green-500 text-white px-4 py-2 rounded text-sm inline-block font-bold hover:bg-green-600';
    link.textContent = send;
    const update = () => { link.href = 'https://wa.me/?text=' + encodeURIComponent(input.value); };
    input.addEventListener('input', update);
    update();
    box.replaceChildren(label, input, link);
  }

  function clear() {
    document.getElementById('whatsapp-output')?.remove();
    document.getElementById('wa-team').value = '';
    document.getElementById('wa-time').value = '';
    document.getElementById('wa-facility').selectedIndex = 0;
  }

  root.AthledoWhatsAppPreview = { show, clear };
})(window);
