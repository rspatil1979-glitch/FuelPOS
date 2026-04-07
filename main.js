// --- Database (LocalStorage Simulation) ---
const DB = {
  get(key, defaultVal) {
    const data = localStorage.getItem(`fuelpos_${key}`);
    return data ? JSON.parse(data) : defaultVal;
  },
  set(key, val) {
    localStorage.setItem(`fuelpos_${key}`, JSON.stringify(val));
  }
};

// Initial Default State
const defaultInventory = [
  { id: 'petrol1', name: 'Petrol', type: 'petrol', price: 96.72, capacity: 10000, current: 8500, unit: 'L' },
  { id: 'diesel1', name: 'Diesel', type: 'diesel', price: 89.62, capacity: 15000, current: 12000, unit: 'L' },
  { id: 'xp1', name: 'Premium Petrol', type: 'premium', price: 101.20, capacity: 5000, current: 3000, unit: 'L' },
  { id: 'cng1', name: 'CNG', type: 'cng', price: 85.00, capacity: 2000, current: 950, unit: 'Kg' }
];

// Run a migration to add unit if missing
let storedInv = DB.get('inventory');
if (storedInv) {
  let mapped = storedInv.map(t => ({...t, unit: t.unit || 'L'}));
  let hasCng = mapped.find(t => t.type === 'cng');
  if(!hasCng) mapped.push(defaultInventory[3]); // inject CNG if old save
  DB.set('inventory', mapped);
} else {
  DB.set('inventory', defaultInventory);
}
if (!localStorage.getItem('fuelpos_company')) {
  DB.set('company', {
    name: 'FastTrack Fuels',
    address: '123 Highway, Metropolis, 100010',
    gst: '22AAAAA0000A1Z5',
    license: 'LNO-12345',
    phone: '9876543210',
    logo: '',
    printSettings: { fontFamily: "'Inter', monospace", fontSize: "13px", marginTop: "0", marginBottom: "0", marginLeft: "0", marginRight: "0", width: "80" }
  });
}
if (!localStorage.getItem('fuelpos_users')) {
  DB.set('users', [{ username: 'admin', password: '123', role: 'admin' }]);
}
if (!localStorage.getItem('fuelpos_app_pin')) {
  DB.set('app_pin', ''); // App level quick PIN
}

// --- App State & Initialization ---
let currentState = {
  inventory: DB.get('inventory'),
  customers: DB.get('customers', []),
  bills: DB.get('bills', []),
  company: DB.get('company'),
  users: DB.get('users', []),
  appPin: DB.get('app_pin', '')
};

let currentUser = null;

function saveState(key) {
  DB.set(key, currentState[key]);
}

// --- Auth System ---
const loginScreen = document.getElementById('login-screen');
const appLayout = document.getElementById('app');

document.getElementById('login-form').addEventListener('submit', (e) => {
   e.preventDefault();
   const u = document.getElementById('login-username').value;
   const p = document.getElementById('login-password').value;
   
   // Handle global APP PIN Quick Login
   if(currentState.appPin && currentState.appPin === p && !u) {
       currentUser = { username: 'Cashier (PIN)', role: 'cashier' }; // fallback cashier via PIN
       loginScreen.style.display = 'none';
       appLayout.style.display = 'flex';
       applyRoleToUI();
       return;
   }
   
   const found = currentState.users.find(x => x.username === u && x.password === p);
   if (found) {
       currentUser = found;
       loginScreen.style.display = 'none';
       appLayout.style.display = 'flex';
       applyRoleToUI();
   } else {
       alert("Invalid credentials.");
   }
});

let btnLogout = document.getElementById('btn-logout');
if(btnLogout) {
   btnLogout.addEventListener('click', (e) => {
      e.preventDefault();
      currentUser = null;
      loginScreen.style.display = 'flex';
      appLayout.style.display = 'none';
      document.getElementById('login-form').reset();
   });
}

function applyRoleToUI() {
   const adminEls = document.querySelectorAll('.admin-only');
   if (currentUser.role !== 'admin') {
       adminEls.forEach(el => el.style.display = 'none');
       // boot if they are on a forbidden page
       document.querySelector('[data-target="pos-view"]').click();
   } else {
       adminEls.forEach(el => el.style.display = '');
       renderUsers();
   }
}

// --- Navigation ---
document.querySelectorAll('.nav-item').forEach(link => {
  link.addEventListener('click', (e) => {
    if(e.currentTarget.id === 'btn-logout') return;
    
    e.preventDefault();
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    e.currentTarget.classList.add('active');
    
    const targetId = e.currentTarget.getAttribute('data-target');
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active-view'));
    document.getElementById(targetId).classList.add('active-view');
  });
});

// --- Settings Module ---
const companyForm = document.getElementById('company-form');
const logoInput = document.getElementById('company-logo');

// Load settings
if(!currentState.company.printSettings) {
    currentState.company.printSettings = { fontFamily: "'Inter', monospace", fontSize: "13px", marginTop: "0", marginBottom: "0", marginLeft: "0", marginRight: "0", width: "80" };
}

document.getElementById('company-name').value = currentState.company.name;
document.getElementById('company-address').value = currentState.company.address;
document.getElementById('company-gst').value = currentState.company.gst;
document.getElementById('company-license').value = currentState.company.license || '';
document.getElementById('company-phone').value = currentState.company.phone;
if(document.getElementById('company-footer')) {
    document.getElementById('company-footer').value = currentState.company.footer || '';
}

function updateLogoPreviews() {
  const preview = document.getElementById('logo-preview-container');
  const mini = document.getElementById('company-header-display');
  const rmBtn = document.getElementById('btn-remove-logo');
  
  if (currentState.company.logo) {
    if(preview) preview.innerHTML = `<img src="${currentState.company.logo}" style="max-height:80px; margin-top:10px; border-radius:4px;">`;
    if(mini) mini.innerHTML = `<img src="${currentState.company.logo}" style="height:30px; margin-right:8px; border-radius:4px;"> <h2>${currentState.company.name}</h2>`;
    if(rmBtn) rmBtn.style.display = 'inline-block';
  } else {
    if(preview) preview.innerHTML = '';
    if(mini) mini.innerHTML = `<h2>${currentState.company.name}</h2>`;
    if(rmBtn) rmBtn.style.display = 'none';
  }
}
updateLogoPreviews();

const rmBtnAction = document.getElementById('btn-remove-logo');
if(rmBtnAction) {
    rmBtnAction.addEventListener('click', () => {
        currentState.company.logo = "";
        const cLogoInput = document.getElementById('company-logo');
        if(cLogoInput) cLogoInput.value = "";
        updateLogoPreviews();
        saveState('company');
    });
}

if(logoInput) {
  logoInput.addEventListener('change', function() {
    const file = this.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = function(e) {
        currentState.company.logo = e.target.result;
        updateLogoPreviews();
      }
      reader.readAsDataURL(file);
    }
  });
}

const fontFamNode = document.getElementById('setting-font-family');
const fontSzNode = document.getElementById('setting-font-size');
const mTopNode = document.getElementById('setting-margin-top');
const mBotNode = document.getElementById('setting-margin-bottom');
const mLftNode = document.getElementById('setting-margin-left');
const mRgtNode = document.getElementById('setting-margin-right');
const widthNode = document.getElementById('setting-paper-width');
const printLogoNode = document.getElementById('setting-print-logo');
const savePrintBtn = document.getElementById('btn-save-printer-settings');

if(fontFamNode) {
    fontFamNode.value = currentState.company.printSettings.fontFamily || "'Inter', monospace";
    fontSzNode.value = currentState.company.printSettings.fontSize || "13px";
    mTopNode.value = currentState.company.printSettings.marginTop || "0";
    mBotNode.value = currentState.company.printSettings.marginBottom || "0";
    mLftNode.value = currentState.company.printSettings.marginLeft || "0";
    mRgtNode.value = currentState.company.printSettings.marginRight || "0";
    widthNode.value = currentState.company.printSettings.width || "80";
    
    if(printLogoNode && currentState.company.printSettings.printLogo !== undefined) {
        printLogoNode.checked = currentState.company.printSettings.printLogo;
    }

    savePrintBtn.addEventListener('click', () => {
        currentState.company.printSettings = {
            fontFamily: fontFamNode.value,
            fontSize: fontSzNode.value,
            marginTop: mTopNode.value || "0",
            marginBottom: mBotNode.value || "0",
            marginLeft: mLftNode.value || "0",
            marginRight: mRgtNode.value || "0",
            width: widthNode.value || "80",
            printLogo: printLogoNode ? printLogoNode.checked : false
        };
        saveState('company');
        alert('Printer Settings Saved Successfully!');
    });
}

companyForm.addEventListener('submit', (e) => {
  e.preventDefault();
  currentState.company.name = document.getElementById('company-name').value;
  currentState.company.address = document.getElementById('company-address').value;
  currentState.company.gst = document.getElementById('company-gst').value;
  currentState.company.license = document.getElementById('company-license').value;
  currentState.company.phone = document.getElementById('company-phone').value;
  
  if(document.getElementById('company-footer')) {
      currentState.company.footer = document.getElementById('company-footer').value;
  }
  
  const pNode = document.getElementById('company-app-pin');
  if(pNode) {
      currentState.appPin = pNode.value;
      saveState('appPin');
  }
  
  saveState('company');
  const mini = document.getElementById('company-header-display');
  if(mini) mini.innerHTML = `<h2>${currentState.company.name}</h2>`;
  
  alert('Company Info & Secuirty Saved!');
});

// --- Add Product Module ---
document.getElementById('btn-toggle-add-product').addEventListener('click', () => {
   const panel = document.getElementById('add-product-panel');
   panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
});

document.getElementById('add-product-form').addEventListener('submit', (e) => {
   e.preventDefault();
   const newId = 'prod_' + Date.now();
   
   const newProd = {
      id: newId,
      name: document.getElementById('new-prod-name').value,
      type: document.getElementById('new-prod-type').value,
      unit: document.getElementById('new-prod-unit').value,
      price: parseFloat(document.getElementById('new-prod-price').value),
      capacity: parseFloat(document.getElementById('new-prod-capacity').value),
      current: parseFloat(document.getElementById('new-prod-current').value)
   };
   
   currentState.inventory.push(newProd);
   saveState('inventory');
   renderInventory();
   
   e.target.reset();
   document.getElementById('add-product-panel').style.display = 'none';
   alert('New Product added successfully!');
});

// --- Inventory Module ---
function renderInventory() {
  const grid = document.getElementById('inventory-grid');
  grid.innerHTML = '';
  
  currentState.inventory.forEach(tank => {
    const percentage = (tank.current / tank.capacity) * 100;
    let badgeClass = 'badge-petrol';
    if(tank.type === 'diesel') badgeClass = 'badge-diesel';
    else if(tank.type === 'premium') badgeClass = 'badge-premium';
    else if(tank.type === 'cng') badgeClass = 'badge-cng';
    
    grid.innerHTML += `
      <div class="tank-card">
        <div class="tank-header">
          <div class="tank-title">${tank.name} <span class="badge ${badgeClass}">${tank.type}</span></div>
          <div class="tank-price">₹${tank.price.toFixed(2)}/${tank.unit}</div>
        </div>
        <div class="tank-level-container">
          <div class="tank-level-fill" style="width: ${percentage}%; background-color: ${tank.type === 'diesel' ? '#facc15' : tank.type === 'premium' ? '#f87171' : tank.type === 'cng' ? '#22d3ee' : '#4ade80'}"></div>
        </div>
        <div class="tank-stats">
          <span>Current: ${tank.current.toFixed(0)} ${tank.unit}</span>
          <span>Capacity: ${tank.capacity} ${tank.unit}</span>
        </div>
        <div class="tank-actions">
           <button class="btn btn-outline btn-sm" onclick="updatePrice('${tank.id}')">Edit Price</button>
        </div>
      </div>
    `;
  });
  
  // Update POS select
  const fuelSelect = document.getElementById('fuel-type');
  fuelSelect.innerHTML = '<option value="" disabled selected>Select Fuel</option>';
  currentState.inventory.forEach(tank => {
    fuelSelect.innerHTML += `<option value="${tank.id}">${tank.name} - ₹${tank.price.toFixed(2)}/${tank.unit}</option>`;
  });
}

window.updatePrice = function(id) {
  const tank = currentState.inventory.find(t => t.id === id);
  if(tank) {
    const newPrice = prompt(`Enter new price for ${tank.name}:`, tank.price);
    if(newPrice && !isNaN(newPrice)) {
      tank.price = parseFloat(newPrice);
      saveState('inventory');
      renderInventory();
    }
  }
}

// --- POS Module ---
const billingForm = document.getElementById('billing-form');
const fuelSelect = document.getElementById('fuel-type');
const entryValue = document.getElementById('entry-value');
const modeRadios = document.getElementsByName('entry-mode');
const customDateNode = document.getElementById('bill-custom-date');
const pumpNode = document.getElementById('bill-pump');
const nozzleNode = document.getElementById('bill-nozzle');
const vehicleNode = document.getElementById('bill-vehicle');
const customerNode = document.getElementById('bill-customer');


let currentRate = 0;
let currentUnit = 'L';
let currentMode = 'amount'; // amount or volume

modeRadios.forEach(r => {
  r.addEventListener('change', (e) => {
    currentMode = e.target.value;
    document.getElementById('entry-value-label').innerText = currentMode === 'amount' ? 'Amount (₹)' : `Quantity (${currentUnit})`;
    entryValue.placeholder = currentMode === 'amount' ? '0.00' : '0.00';
    calculateTotals();
  });
});

fuelSelect.addEventListener('change', (e) => {
  const tank = currentState.inventory.find(t => t.id === e.target.value);
  currentRate = tank ? tank.price : 0;
  currentUnit = tank ? tank.unit : 'L';
  
  // update label if current mode is volume
  if(currentMode === 'volume') {
      document.getElementById('entry-value-label').innerText = `Quantity (${currentUnit})`;
  }
  
  calculateTotals();
});

entryValue.addEventListener('input', calculateTotals);

function calculateTotals() {
  const val = parseFloat(entryValue.value) || 0;
  let volume = 0;
  let amount = 0;
  
  if (currentRate > 0) {
    if (currentMode === 'amount') {
      amount = val;
      volume = amount / currentRate;
    } else {
      volume = val;
      amount = volume * currentRate;
    }
  }
  
  document.getElementById('summary-rate').innerText = `₹${currentRate.toFixed(2)}/${currentUnit}`;
  document.getElementById('summary-volume').innerText = `${volume.toFixed(2)} ${currentUnit}`;
  document.getElementById('summary-total').innerText = `₹${amount.toFixed(2)}`;
}

function renderRecentBills() {
  const tbody = document.getElementById('recent-bills-body');
  tbody.innerHTML = '';
  // Show last 10 bills
  const recent = currentState.bills.slice().reverse().slice(0, 10);
  
  recent.forEach(bill => {
    tbody.innerHTML += `
      <tr>
        <td>#${bill.id}</td>
        <td>${new Date(bill.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
        <td>${bill.fuelName}</td>
        <td>₹${bill.amount.toFixed(2)}</td>
        <td>
           <button class="btn btn-outline" style="padding: 0.3rem 0.6rem; margin-right: 0.3rem;" onclick="viewBill('${bill.id}')">View</button>
           <button class="btn btn-primary" style="padding: 0.3rem 0.6rem;" onclick="printReceipt('${bill.id}')">Print</button>
        </td>
      </tr>
    `;
  });
}

function generatePrintableReceiptHtml(bill) {
  const c = currentState.company;
  const showLogo = c.printSettings && c.printSettings.printLogo !== false;
  const logoHtml = (c.logo && showLogo) ? `<img src="${c.logo}" alt="Logo">` : '';
  const licHtml = c.license ? `<p>Lic No: ${c.license}</p>` : '';
  const fFam = c.printSettings && c.printSettings.fontFamily ? c.printSettings.fontFamily : "'Inter', monospace";
  const fSz = c.printSettings && c.printSettings.fontSize ? c.printSettings.fontSize : "13px";
  const mt = c.printSettings && c.printSettings.marginTop ? c.printSettings.marginTop : "0";
  const mr = c.printSettings && c.printSettings.marginRight ? c.printSettings.marginRight : "0";
  const mb = c.printSettings && c.printSettings.marginBottom ? c.printSettings.marginBottom : "0";
  const ml = c.printSettings && c.printSettings.marginLeft ? c.printSettings.marginLeft : "0";
  const pMargin = `${mt}mm ${mr}mm ${mb}mm ${ml}mm`;
  const pWidth = (c.printSettings && c.printSettings.width && c.printSettings.width !== "") ? c.printSettings.width + "mm" : "80mm";
  
  return `
    <div class="receipt" style="font-family: ${fFam}; font-size: ${fSz}; margin: ${pMargin}; max-width: ${pWidth};">
      <div class="receipt-wrapper">
      <div class="receipt-header">
        ${logoHtml}
        <h2>${c.name}</h2>
        <p>${c.address}</p>
        <p>GST: ${c.gst}</p>
        ${licHtml}
        <p>Ph: ${c.phone}</p>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Bill No:</span>
        <span>#${bill.id}</span>
      </div>
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Date:</span>
        <span>${new Date(bill.date).toLocaleString()}</span>
      </div>
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Cashier:</span>
        <span>${bill.cashier}</span>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Terminal:</span>
        <span>${bill.pump ? `Pump ${bill.pump}` : 'N/A'} - Nz ${bill.nozzle || 'N/A'}</span>
      </div>
      ${bill.vehicle ? `
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Vehicle:</span>
        <span>${bill.vehicle}</span>
      </div>` : ''}
      ${bill.customer ? `
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Customer:</span>
        <span>${bill.customer}</span>
      </div>` : ''}
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Product:</span>
        <span>${bill.fuelName}</span>
      </div>
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Rate:</span>
        <span>₹${bill.rate.toFixed(2)}/${bill.unit}</span>
      </div>
      <div class="receipt-row" style="font-size: ${fSz};">
        <span>Volume:</span>
        <span>${bill.volume.toFixed(2)} ${bill.unit}</span>
      </div>
      <div class="receipt-total" style="font-size: calc(${fSz} + 3px);">
        <span>Total Amount:</span>
        <span>₹${bill.amount.toFixed(2)}</span>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-footer">
        *** ${c.footer || 'Thank you for visiting!'} ***
      </div>
      </div>
    </div>
  `;
}

// --- Bill Review Modal ---
const billModal = document.getElementById('bill-modal');
const closeBillModal = document.getElementById('close-bill-modal');
let currentViewedBill = null;

window.viewBill = function(billId) {
    const bill = currentState.bills.find(b => b.id.toString() === billId.toString());
    if (!bill) return;

    currentViewedBill = bill;
    const detailsDiv = document.getElementById('modal-bill-details');
    // Ensure styles render correctly in modal by overriding print-only class hiding
    detailsDiv.innerHTML = generatePrintableReceiptHtml(bill);
    
    // Some minor style tweaks for modal presentation
    const r = detailsDiv.querySelector('.receipt');
    if(r) {
        r.style.margin = "0 auto"; // override the margin parameter for view ONLY
        r.style.width = "100%";
    }
    
    billModal.style.display = 'block';
}

closeBillModal.onclick = function() {
    billModal.style.display = 'none';
}

window.onclick = function(event) {
    if (event.target == billModal) {
        billModal.style.display = 'none';
    }
}

document.getElementById('modal-btn-print').addEventListener('click', () => {
    if(currentViewedBill) {
        printReceipt(currentViewedBill.id);
    }
});

document.getElementById('modal-btn-share').addEventListener('click', async () => {
    if(!currentViewedBill) return;
    
    const b = currentViewedBill;
    const shareText = `Fuel Receipt\nDate: ${new Date(b.date).toLocaleString()}\nProduct: ${b.fuelName}\nAmount: ₹${b.amount.toFixed(2)}\nVolume: ${b.volume.toFixed(2)} ${b.unit}\nPump: ${b.pump || 'N/A'}\nThank you!`;
    
    try {
        if (navigator.share) {
            await navigator.share({
                title: 'Fuel Receipt',
                text: shareText
            });
        } else {
            // fallback clipboard
            await navigator.clipboard.writeText(shareText);
            alert("Receipt details copied to clipboard!");
        }
    } catch(err) {
        console.log("Sharing failed", err);
    }
});

// --- Printing Service ---

// 1. Standard Web Print Array
window.printReceipt = function(billId) {
  const bill = currentState.bills.find(b => b.id.toString() === billId.toString());
  if (!bill) return;
  
  // Choose print method. For MVP, fallback to Standard Print
  if (bluetoothDevice && bluetoothDevice.gatt.connected) {
    printBluetooth(bill);
  } else {
    const printArea = document.getElementById('print-area');
    printArea.innerHTML = generatePrintableReceiptHtml(bill);
    window.print();
  }
}

document.getElementById('btn-test-standard-print').addEventListener('click', () => {
  const dummyBill = {
       id: '9999',
       date: new Date().getTime(),
       fuelName: 'Test Fuel',
       rate: 100.00,
       volume: 5.00,
       amount: 500.00
  };
  const printArea = document.getElementById('print-area');
  printArea.innerHTML = generatePrintableReceiptHtml(dummyBill);
  window.print();
});

// 2. Web Bluetooth Printer Setup
let bluetoothDevice = null;
let printCharacteristic = null;

document.getElementById('btn-pair-bluetooth').addEventListener('click', async () => {
  try {
    const statusBadge = document.getElementById('bt-status');
    statusBadge.innerText = 'Requesting...';
    
    // Most ESC/POS bluetooth printers have similar service UUIDs. 
    // Examples: 000018f0-0000-1000-8000-00805f9b34fb or E7810A71-73AE-499D-8C15-FAA9AEF0C3F2
    bluetoothDevice = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb', '0000fee7-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2']
    });

    statusBadge.innerText = 'Connecting...';
    const server = await bluetoothDevice.gatt.connect();
    
    // We try to find the standard custom service
    const services = await server.getPrimaryServices();
    if(services.length === 0) throw new Error("No services found");
    
    const service = services[0]; // just picking first for demonstration
    const characteristics = await service.getCharacteristics();
    
    // Assume a write characteristic is found
    printCharacteristic = characteristics.find(c => c.properties.write || c.properties.writeWithoutResponse);
    
    if (printCharacteristic) {
      statusBadge.innerText = 'Connected: ' + bluetoothDevice.name;
      statusBadge.className = 'status-badge status-online';
    } else {
      throw new Error("No writable characteristic found");
    }

  } catch(e) {
    console.error(e);
    document.getElementById('bt-status').innerText = 'Failed: ' + e.message;
    document.getElementById('bt-status').className = 'status-badge status-offline';
  }
});

// ESC POS helper
function textToEscPos(text) {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text + '\n');
  return bytes;
}

async function getImageRasterBytes(base64Str) {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
       const canvas = document.createElement('canvas');
       const ctx = canvas.getContext('2d');
       const maxWidth = 192; // 24 bytes wide, fits most 58mm without wrapping
       const scale = maxWidth / img.width;
       const width = maxWidth;
       const height = Math.floor(img.height * scale);
       canvas.width = width;
       canvas.height = height;
       // fill white bg to avoid transparency black blobs
       ctx.fillStyle = '#FFFFFF';
       ctx.fillRect(0, 0, width, height);
       ctx.drawImage(img, 0, 0, width, height);
       
       const imgData = ctx.getImageData(0, 0, width, height).data;
       const widthBytes = Math.floor((width + 7) / 8);
       const dataLength = widthBytes * height;
       const bytes = new Uint8Array(8 + dataLength);
       
       // ESC/POS GS v 0 p m xL xH yL yH
       bytes[0] = 0x1D; bytes[1] = 0x76; bytes[2] = 0x30; bytes[3] = 0x00;
       bytes[4] = widthBytes & 0xFF;
       bytes[5] = (widthBytes >> 8) & 0xFF;
       bytes[6] = height & 0xFF;
       bytes[7] = (height >> 8) & 0xFF;
       
       let offset = 8;
       for (let y = 0; y < height; y++) {
         for (let x = 0; x < widthBytes; x++) {
           let byte = 0;
           for (let b = 0; b < 8; b++) {
             const px = (x * 8) + b;
             if (px < width) {
               const idx = (y * width + px) * 4;
               const brightness = (imgData[idx] + imgData[idx+1] + imgData[idx+2]) / 3;
               if (brightness < 128) {
                  byte |= (1 << (7 - b));
               }
             }
           }
           bytes[offset++] = byte;
         }
       }
       resolve(bytes);
    };
    img.onerror = () => resolve(null); // skip if invalid
  });
}

async function printBluetooth(bill) {
  if(!printCharacteristic) {
    alert("Bluetooth Printer not connected.");
    return;
  }
  
  try {
    const c = currentState.company;
    const INIT = new Uint8Array([0x1B, 0x40]); // Initialize
    const ALIGN_CENTER = new Uint8Array([0x1B, 0x61, 0x01]);
    const ALIGN_LEFT = new Uint8Array([0x1B, 0x61, 0x00]);
    const BOLD_ON = new Uint8Array([0x1B, 0x45, 0x01]);
    const BOLD_OFF = new Uint8Array([0x1B, 0x45, 0x00]);
    const PAPER_CUT = new Uint8Array([0x1D, 0x56, 0x00]); // Full cut
    
    // Format receipt text
    let receiptLines = [];
    receiptLines.push(INIT);
    receiptLines.push(ALIGN_CENTER);
    
    if (c.logo && c.printSettings && c.printSettings.printLogo !== false) {
        const rasterBytes = await getImageRasterBytes(c.logo);
        if (rasterBytes) {
             receiptLines.push(rasterBytes);
        }
    }
    
    receiptLines.push(BOLD_ON);
    receiptLines.push(textToEscPos(c.name));
    receiptLines.push(BOLD_OFF);
    receiptLines.push(textToEscPos(c.address));
    receiptLines.push(textToEscPos(`GST: ${c.gst}`));
    if(c.license) receiptLines.push(textToEscPos(`Lic No: ${c.license}`));
    receiptLines.push(textToEscPos(`Ph: ${c.phone}`));
    receiptLines.push(textToEscPos("--------------------------------"));
    receiptLines.push(ALIGN_LEFT);
    receiptLines.push(textToEscPos(`Bill No: #${bill.id}`));
    receiptLines.push(textToEscPos(`Date: ${new Date(bill.date).toLocaleString()}`));
    receiptLines.push(textToEscPos(`Cashier: ${bill.cashier}`));
    receiptLines.push(textToEscPos("--------------------------------"));
    receiptLines.push(textToEscPos(`Terminal: Pump ${bill.pump || 'N/A'} / Nz ${bill.nozzle || 'N/A'}`));
    if(bill.vehicle) receiptLines.push(textToEscPos(`Vehicle: ${bill.vehicle}`));
    if(bill.customer) receiptLines.push(textToEscPos(`Customer: ${bill.customer}`));
    receiptLines.push(textToEscPos(`Product: ${bill.fuelName}`));
    receiptLines.push(textToEscPos(`Rate:   Rs.${bill.rate.toFixed(2)}/${bill.unit}`));
    receiptLines.push(textToEscPos(`Volume: ${bill.volume.toFixed(2)} ${bill.unit}`));
    receiptLines.push(textToEscPos("--------------------------------"));
    receiptLines.push(BOLD_ON);
    receiptLines.push(textToEscPos(`Total:  Rs.${bill.amount.toFixed(2)}`));
    receiptLines.push(BOLD_OFF);
    receiptLines.push(textToEscPos("--------------------------------"));
    receiptLines.push(ALIGN_CENTER);
    receiptLines.push(textToEscPos(c.footer || "Thank You!"));
    receiptLines.push(textToEscPos("\n\n\n")); // Feed paper
    if(PAPER_CUT) receiptLines.push(PAPER_CUT);
    
    // Transmit in chunks to respect BLE MTU limits (max ~100-512 bytes)
    for (let chunk of receiptLines) {
        for (let i = 0; i < chunk.length; i += 128) {
           await printCharacteristic.writeValue(chunk.slice(i, i + 128));
        }
    }
    
  } catch(e) {
    console.error("Print Error", e);
    alert("Print Error: " + e.message);
  }
}

// 3. Web USB Printer Setup
let usbDevice = null;
document.getElementById('btn-pair-usb').addEventListener('click', async () => {
    try {
        const statusBadge = document.getElementById('usb-status');
        statusBadge.innerText = 'Requesting...';
        
        usbDevice = await navigator.usb.requestDevice({ filters: [{ classCode: 7 }] }); // Class 7 is Printer
        await usbDevice.open();
        await usbDevice.selectConfiguration(1);
        await usbDevice.claimInterface(0);

        statusBadge.innerText = 'Connected: ' + usbDevice.productName;
        statusBadge.className = 'status-badge status-online';
    } catch(e) {
        console.error(e);
        document.getElementById('usb-status').innerText = 'Failed: ' + e.message;
        document.getElementById('usb-status').className = 'status-badge status-offline';
    }
});

// Run Invoice Generation
billingForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const typeId = fuelSelect.value;
  const val = parseFloat(entryValue.value);
  if (!typeId || isNaN(val) || val <= 0) {
    alert("Please enter valid billing details.");
    return;
  }
  
  const tank = currentState.inventory.find(t => t.id === typeId);
  currentRate = tank.price;
  
  let volume = 0;
  let amount = 0;
  if (currentMode === 'amount') {
    amount = val;
    volume = amount / currentRate;
  } else {
    volume = val;
    amount = volume * currentRate;
  }
  
  // deduct inventory
  if (tank.current >= volume) {
    tank.current -= volume;
  } else {
    alert("Insufficient fuel in tank!");
    return;
  }
  
  saveState('inventory');
  
  let billDate = Date.now();
  if (currentUser && currentUser.role === 'admin' && customDateNode.value) {
      billDate = new Date(customDateNode.value).getTime() || Date.now();
  }
  
  const newBill = {
    id: String(Date.now()).slice(-6),
    date: billDate,
    fuelId: typeId,
    fuelName: tank.name,
    rate: currentRate,
    volume: volume,
    unit: tank.unit,
    amount: amount,
    cashier: currentUser ? currentUser.username : 'System',
    pump: pumpNode.value,
    nozzle: nozzleNode.value,
    vehicle: vehicleNode.value.toUpperCase(),
    customer: customerNode ? customerNode.value : ''
  };
  
  currentState.bills.push(newBill);
  saveState('bills');
  
  renderInventory();
  renderRecentBills();
  
  // reset form
  entryValue.value = '';
  if(vehicleNode) vehicleNode.value = '';
  if(customerNode) customerNode.value = '';
  document.getElementById('summary-rate').innerText = `₹${currentRate.toFixed(2)}/${tank.unit}`;
  document.getElementById('summary-volume').innerText = `0.00 ${tank.unit}`;
  document.getElementById('summary-total').innerText = `₹0.00`;
  
  // trigger print
  printReceipt(newBill.id);
});

// --- Backup & Restore ---
document.getElementById('btn-backup-data').addEventListener('click', () => {
    // Generate JSON string
    const dataStr = JSON.stringify(currentState);
    // Create Blob
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    // Create invisible anchor and click it to download
    const a = document.createElement("a");
    a.href = url;
    a.download = `FuelPOS_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

document.getElementById('file-restore-data').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const parsed = JSON.parse(event.target.result);
            if (parsed && parsed.inventory && parsed.company) {
                // Warning
                if (!confirm("Are you sure you want to restore? This will REPLACE all current data.")) return;
                
                // Backup existing just in case
                DB.set('backup_auto', currentState);
                
                currentState = parsed;
                saveState('inventory');
                saveState('customers');
                saveState('bills');
                saveState('company');
                
                alert("Restore successful! Reloading...");
                window.location.reload();
            } else {
                alert("Invalid backup file structure.");
            }
        } catch(err) {
            alert("Error reading file: " + err.message);
        }
    };
    reader.readAsText(file);
});

document.getElementById('add-user-form').addEventListener('submit', (e) => {
   e.preventDefault();
   const user = {
       username: document.getElementById('new-username').value,
       password: document.getElementById('new-password').value,
       role: document.getElementById('new-user-role').value
   };
   currentState.users.push(user);
   saveState('users');
   renderUsers();
   e.target.reset();
   alert("User added!");
});

function renderUsers() {
   const tbody = document.getElementById('users-body');
   tbody.innerHTML = '';
   currentState.users.forEach((u, index) => {
       tbody.innerHTML += `
         <tr>
           <td>${u.username}</td>
           <td>${u.role}</td>
           <td>
             <button class="btn btn-outline btn-sm" style="margin-right:0.5rem;" onclick="resetUserPassword(${index})">Set Password</button>
             <button class="btn btn-primary btn-sm" onclick="deleteUser(${index})">Del</button>
           </td>
         </tr>
       `;
   });
   
   // Handle APP PIN loading
   if(document.getElementById('company-app-pin')) {
       document.getElementById('company-app-pin').value = currentState.appPin || '';
   }
}

window.resetUserPassword = function(idx) {
    const newPwd = prompt(`Set new Password/PIN for ${currentState.users[idx].username}:`);
    if(newPwd && newPwd.trim() !== '') {
        currentState.users[idx].password = newPwd.trim();
        saveState('users');
        alert("Password updated successfully!");
    }
}

window.deleteUser = function(idx) {
    if(currentState.users[idx].username === 'admin') {
        alert("Cannot delete primary admin.");
        return;
    }
    if(confirm(`Delete user ${currentState.users[idx].username}?`)) {
        currentState.users.splice(idx, 1);
        saveState('users');
        renderUsers();
    }
}

// App PIN binding logic inside settings map
const appPinForm = document.getElementById('company-form'); // we'll bind to the global settings form or create a specific listener if we inject an App PIN section.

// Initialize Defaults
renderInventory();
renderRecentBills();
