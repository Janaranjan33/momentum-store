export const emptyAddress = {
  house: '',
  street: '',
  city: '',
  state: '',
  pincode: '',
};

const addressLabels = {
  house: 'House',
  street: 'Street',
  city: 'City',
  state: 'State',
  pincode: 'Pincode',
};

export function parseAddress(address = '') {
  const fields = { ...emptyAddress };
  let parsedAny = false;

  for (const line of address.split(/\r?\n/)) {
    const match = line.match(/^\s*(House|Door number|Street|Area|City|District|State|Pincode)\s*:\s*(.*)\s*$/i);
    if (!match) continue;
    const label = match[1].toLowerCase();
    const key = label === 'house' || label === 'door number' ? 'house'
      : label === 'street' || label === 'area' ? 'street'
        : label === 'district' ? null
          : Object.keys(addressLabels).find((field) => addressLabels[field].toLowerCase() === label);
    if (!key) continue;
    fields[key] = match[2].trim();
    parsedAny = true;
  }

  // Keep legacy free-form addresses visible and editable after upgrading the form.
  if (!parsedAny && address.trim()) fields.street = address.trim();
  return fields;
}

export function formatAddress(fields) {
  return Object.entries(addressLabels)
    .filter(([key]) => String(fields[key] || '').trim())
    .map(([key, label]) => `${label}: ${String(fields[key]).trim().replace(/\s+/g, ' ')}`)
    .join('\n');
}
