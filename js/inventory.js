// Inventory, Chest, and Item Combine Systems for Bio-Escape

export const ITEMS = {
  handgun: { 
    id: 'handgun', 
    name: 'Handgun', 
    icon: '🔫', 
    desc: 'M92F 9mm to\'pponchasi. Omon qolish uchun ishonchli boshlang\'ich qurol.', 
    stackable: false, 
    type: 'weapon', 
    ammoType: 'handgun_ammo', 
    maxAmmo: 15 
  },
  shotgun: { 
    id: 'shotgun', 
    name: 'Shotgun', 
    icon: '💥', 
    desc: '12-kalibrli pompalı shotgun. Yaqin masofadan juda halokatli.', 
    stackable: false, 
    type: 'weapon', 
    ammoType: 'shotgun_ammo', 
    maxAmmo: 6 
  },
  handgun_ammo: { 
    id: 'handgun_ammo', 
    name: 'Handgun Ammo', 
    icon: '🍬', 
    desc: 'To\'pponcha uchun 9mm kalibrli o\'qlar to\'plami.', 
    stackable: true, 
    maxStack: 30, 
    type: 'ammo' 
  },
  shotgun_ammo: { 
    id: 'shotgun_ammo', 
    name: 'Shotgun Ammo', 
    icon: '🐚', 
    desc: 'Shotgun quroli uchun mo\'ljallangan gilzali o\'qlar.', 
    stackable: true, 
    maxStack: 12, 
    type: 'ammo' 
  },
  green_herb: { 
    id: 'green_herb', 
    name: 'Green Herb', 
    icon: '🌿', 
    desc: 'Shifobaxsh yashil o\'t. Sog\'liqni qisman tiklaydi (Caution -> Fine).', 
    stackable: false, 
    type: 'herb' 
  },
  red_herb: { 
    id: 'red_herb', 
    name: 'Red Herb', 
    icon: '🍂', 
    desc: 'Qizil shifobaxsh o\'t. O\'zi ishlatib bo\'lmaydi, yashil o\'t bilan qo\'shiladi.', 
    stackable: false, 
    type: 'herb' 
  },
  mixed_herb: { 
    id: 'mixed_herb', 
    name: 'Mixed Herb (G+R)', 
    icon: '🧪', 
    desc: 'Yashil va qizil o\'tlar aralashmasi. Sog\'liqni to\'liq tiklaydi (Danger -> Fine).', 
    stackable: false, 
    type: 'herb' 
  },
  ink_ribbon: { 
    id: 'ink_ribbon', 
    name: 'Ink Ribbon', 
    icon: '🎗️', 
    desc: 'Yozuv mashinkasi lentasi. O\'yinni saqlash (Save) uchun talab etiladi.', 
    stackable: true, 
    maxStack: 3, 
    type: 'utility' 
  },
  blue_emblem: { 
    id: 'blue_emblem', 
    name: 'Blue Emblem', 
    icon: '💎', 
    desc: 'Burgut tasvirlangan ko\'k rangli metall emblema.', 
    stackable: false, 
    type: 'key' 
  },
  lab_keycard: { 
    id: 'lab_keycard', 
    name: 'Lab Keycard', 
    icon: '💳', 
    desc: 'Laboratoriyaning maxsus eshigini ochish uchun ruxsat beruvchi elektron karta.', 
    stackable: false, 
    type: 'key' 
  },
  elevator_key: { 
    id: 'elevator_key', 
    name: 'Elevator Key', 
    icon: '🔑', 
    desc: 'Bosh liftni (Elevator) ishga tushirish uchun maxsus kalit-karta.', 
    stackable: false, 
    type: 'key' 
  }
};

export class InventoryManager {
  constructor(size = 8) {
    this.maxSize = size;
    this.slots = Array(size).fill(null); // Player inventory
    this.chestSlots = []; // Storage chest (unlimited, dynamic array)
  }

  // Add item to inventory
  addItem(itemId, qty = 1, loadedAmmo = null) {
    const itemDef = ITEMS[itemId];
    if (!itemDef) return false;

    // A. Check stackable items first
    if (itemDef.stackable) {
      for (let i = 0; i < this.maxSize; i++) {
        const slot = this.slots[i];
        if (slot && slot.id === itemId && slot.qty < itemDef.maxStack) {
          const space = itemDef.maxStack - slot.qty;
          const toAdd = Math.min(space, qty);
          slot.qty += toAdd;
          qty -= toAdd;
          if (qty <= 0) return true;
        }
      }
    }

    // B. Find empty slot
    while (qty > 0) {
      const emptyIdx = this.slots.findIndex(s => s === null);
      if (emptyIdx === -1) {
        return false; // Inventory is full
      }

      const instance = {
        id: itemId,
        qty: itemDef.stackable ? Math.min(qty, itemDef.maxStack) : 1
      };

      if (itemDef.type === 'weapon') {
        instance.loadedAmmo = loadedAmmo !== null ? loadedAmmo : itemDef.maxAmmo;
      }

      this.slots[emptyIdx] = instance;
      qty -= instance.qty;
    }

    return true;
  }

  removeItem(slotIndex, qty = 1) {
    const slot = this.slots[slotIndex];
    if (!slot) return false;

    if (ITEMS[slot.id].stackable) {
      slot.qty -= qty;
      if (slot.qty <= 0) {
        this.slots[slotIndex] = null;
      }
    } else {
      this.slots[slotIndex] = null;
    }
    return true;
  }

  // Combine slot 1 and slot 2
  combine(idx1, idx2) {
    const slot1 = this.slots[idx1];
    const slot2 = this.slots[idx2];
    if (!slot1 || !slot2 || idx1 === idx2) return false;

    // 1. Green Herb + Red Herb -> Mixed Herb
    if (
      (slot1.id === 'green_herb' && slot2.id === 'red_herb') ||
      (slot1.id === 'red_herb' && slot2.id === 'green_herb')
    ) {
      this.slots[idx1] = { id: 'mixed_herb', qty: 1 };
      this.slots[idx2] = null;
      return { success: true, message: "O'tlar birlashtirildi: Mixed Herb (G+R) tayyor!" };
    }

    // 2. Weapon + Ammo -> Reload
    const isWeapon1 = ITEMS[slot1.id].type === 'weapon';
    const isWeapon2 = ITEMS[slot2.id].type === 'weapon';

    if (isWeapon1 && ITEMS[slot2.id].type === 'ammo') {
      return this.reloadWeaponSlot(idx1, idx2);
    } else if (isWeapon2 && ITEMS[slot1.id].type === 'ammo') {
      return this.reloadWeaponSlot(idx2, idx1);
    }

    return false;
  }

  reloadWeaponSlot(weaponIdx, ammoIdx) {
    const weaponSlot = this.slots[weaponIdx];
    const ammoSlot = this.slots[ammoIdx];
    const weaponDef = ITEMS[weaponSlot.id];

    if (weaponDef.ammoType !== ammoSlot.id) {
      return { success: false, message: "Mos kelmaydigan o'q turi!" };
    }

    if (weaponSlot.loadedAmmo >= weaponDef.maxAmmo) {
      return { success: false, message: "Qurol o'qlari to'la!" };
    }

    const needed = weaponDef.maxAmmo - weaponSlot.loadedAmmo;
    const toLoad = Math.min(needed, ammoSlot.qty);

    weaponSlot.loadedAmmo += toLoad;
    ammoSlot.qty -= toLoad;

    if (ammoSlot.qty <= 0) {
      this.slots[ammoIdx] = null;
    }

    return { success: true, message: `${weaponDef.name} quroli o'qlandi (${weaponSlot.loadedAmmo}/${weaponDef.maxAmmo}).` };
  }

  // --- ITEM CHEST METHODS ---
  addItemToChest(itemId, qty = 1, loadedAmmo = null) {
    const itemDef = ITEMS[itemId];
    if (!itemDef) return;

    if (itemDef.stackable) {
      // Find stack in chest
      const existing = this.chestSlots.find(s => s.id === itemId && s.qty < itemDef.maxStack);
      if (existing) {
        const space = itemDef.maxStack - existing.qty;
        const toAdd = Math.min(space, qty);
        existing.qty += toAdd;
        qty -= toAdd;
      }
    }

    while (qty > 0) {
      const instance = {
        id: itemId,
        qty: itemDef.stackable ? Math.min(qty, itemDef.maxStack) : 1
      };
      if (itemDef.type === 'weapon') {
        instance.loadedAmmo = loadedAmmo !== null ? loadedAmmo : itemDef.maxAmmo;
      }
      this.chestSlots.push(instance);
      qty -= instance.qty;
    }
  }

  removeItemFromChest(chestIdx) {
    this.chestSlots.splice(chestIdx, 1);
  }

  // --- SAVE & LOAD STATES ---
  save() {
    return {
      slots: JSON.parse(JSON.stringify(this.slots)),
      chestSlots: JSON.parse(JSON.stringify(this.chestSlots))
    };
  }

  load(state) {
    if (state && state.slots) {
      this.slots = state.slots;
      this.chestSlots = state.chestSlots || [];
    }
  }
}
