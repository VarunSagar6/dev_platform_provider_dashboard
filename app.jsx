const { useState, useMemo, useEffect } = React;

const API_BASE = 'http://ec2-44-211-26-182.compute-1.amazonaws.com:8080/api';

function Nav({ current, onChange }) {
  const items = [
    { id: 'home', label: 'Home' },
    { id: 'device-manager', label: 'Device Manager' },
    { id: 'profile-manager', label: 'Profile Manager' },
    { id: 'app-settings', label: 'App Settings' },
    { id: 'customer-registration', label: 'Customer Registration' }
  ];
  return (
    <nav className="navigation">
      {items.map(item => (
        <button
          key={item.id}
          className={`nav-btn ${current === item.id ? 'active' : ''}`}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

function Home() {
  return (
    <section className="content-section active">
      <h2>Welcome to G-nee</h2>
      <p>Welcome to the G-nee Customer Management System. Use the navigation buttons above to access different sections.</p>
    </section>
  );
}

function DeviceStatusTab() {
  const [deviceStatuses, setDeviceStatuses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function fetchDeviceStatuses() {
    setLoading(true);
    setError('');
    try {
      const url = `${API_BASE}/devices/status`;
      const resp = await fetch(url, { method: 'GET', mode: 'cors' });
      const text = await resp.text();
      if (!resp.ok) {
        throw new Error(`Failed to fetch device status (${resp.status}) ${resp.statusText}: ${text || 'No response body'}`);
      }
      const data = text ? JSON.parse(text) : [];
      setDeviceStatuses(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching device status:', err);
    } finally {
      setLoading(false);
    }
  }

  // Fetch on mount
  useEffect(() => {
    fetchDeviceStatuses();
  }, []);

  function formatDate(dateString) {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleString();
    } catch (e) {
      return dateString;
    }
  }

  function formatAge(seconds) {
    if (seconds === undefined || seconds === null) return 'N/A';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }

  function getStatusColor(status) {
    if (!status) return 'device-status-red';
    if (status.available === true) return 'device-status-green';
    if (status.online === true) return 'device-status-yellow';
    return 'device-status-red';
  }

  function getStatusText(status) {
    if (!status) return 'Unknown';
    if (status.available === true) return 'Available';
    if (status.online === true) return 'Online';
    if (status.connected === true) return 'Connected';
    return 'Offline';
  }

  return (
    <div className="device-status-tab">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3>Device Status</h3>
        <button 
          type="button" 
          className="btn-submit" 
          onClick={fetchDeviceStatuses} 
          disabled={loading}
          style={{ padding: '8px 16px', fontSize: '14px' }}
        >
          {loading ? 'Refreshing...' : '🔄 Refresh'}
        </button>
      </div>

      {error && (
        <div className="error-message" style={{ marginBottom: '20px', padding: '15px', background: '#f8d7da', color: '#721c24', borderRadius: '8px' }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {loading && !deviceStatuses.length ? (
        <div className="loading" style={{ textAlign: 'center', padding: '40px' }}>Loading device status...</div>
      ) : deviceStatuses.length === 0 ? (
        <div className="no-results" style={{ textAlign: 'center', padding: '40px' }}>No device status data available.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', marginTop: '20px' }}>
            <thead>
              <tr style={{ background: '#4a90e2', color: 'white' }}>
                <th style={{ padding: '12px', textAlign: 'left' }}>Device ID</th>
                <th style={{ padding: '12px', textAlign: 'left' }}>Last Seen</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Connected</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Available</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Online</th>
                <th style={{ padding: '12px', textAlign: 'left' }}>Last Seen Age</th>
              </tr>
            </thead>
            <tbody>
              {deviceStatuses.map((status, index) => (
                <tr key={status.deviceId || index} style={{ background: index % 2 === 0 ? '#ffffff' : '#f8f9fa' }}>
                  <td style={{ padding: '12px', fontWeight: '600' }}>{status.deviceId || 'N/A'}</td>
                  <td style={{ padding: '12px' }}>{formatDate(status.lastSeen)}</td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span className={`device-status-indicator ${status.connected ? 'device-status-green' : 'device-status-red'}`}></span>
                    {status.connected ? 'Yes' : 'No'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span className={`device-status-indicator ${status.available ? 'device-status-green' : 'device-status-red'}`}></span>
                    {status.available ? 'Yes' : 'No'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span className={`device-status-indicator ${status.online ? 'device-status-green' : 'device-status-red'}`}></span>
                    {status.online ? 'Yes' : 'No'}
                  </td>
                  <td style={{ padding: '12px' }}>{formatAge(status.lastSeenAgeSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TimeZoneTab({ customer }) {
  const [inputMethod, setInputMethod] = useState('timezone'); // 'timezone', 'timezoneMinutes', 'timezoneQuarterHours'
  const [timezoneValue, setTimezoneValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Get customerId from customer object (try id, customerId, or deviceId)
  const customerId = customer?.id || customer?.customerId || customer?.deviceId;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!customerId) {
      setMessage({ type: 'error', text: 'Customer ID not found. Please search for a customer first.' });
      return;
    }

    setSubmitting(true);
    setMessage({ type: '', text: '' });

    let payload = {};
    try {
      switch (inputMethod) {
        case 'timezone':
          if (!timezoneValue.match(/^[+-]\d{2}:\d{2}$/)) {
            throw new Error('Invalid timezone format. Use format: +HH:MM or -HH:MM (e.g., +05:30, -08:00)');
          }
          payload = { timezone: timezoneValue };
          break;
        case 'timezoneMinutes':
          const minutes = parseInt(timezoneValue, 10);
          if (isNaN(minutes)) {
            throw new Error('Timezone minutes must be a valid number');
          }
          payload = { timezoneMinutes: minutes };
          break;
        case 'timezoneQuarterHours':
          const quarterHours = parseInt(timezoneValue, 10);
          if (isNaN(quarterHours)) {
            throw new Error('Timezone quarter hours must be a valid number');
          }
          payload = { timezoneQuarterHours: quarterHours };
          break;
        default:
          throw new Error('Invalid input method');
      }

      const url = `${API_BASE}/timezone/by-customer/${customerId}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        mode: 'cors'
      });

      const text = await resp.text();
      if (!resp.ok) {
        throw new Error(`Failed to set timezone (${resp.status}) ${resp.statusText}: ${text || 'No response body'}`);
      }

      setMessage({ type: 'success', text: 'Timezone set successfully!' });
      setTimezoneValue('');
    } catch (err) {
      console.error('POST /timezone/by-customer error:', err);
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="timezone-tab">
      <h3>Time Zone Settings</h3>
      {!customerId ? (
        <div className="no-results">Please search for a customer first to set timezone.</div>
      ) : (
        <form className="timezone-form" onSubmit={handleSubmit}>
          <div className="form-section">
            <div className="form-group">
              <label>Input Method <span className="required">*</span></label>
              <select 
                value={inputMethod} 
                onChange={e => {
                  setInputMethod(e.target.value);
                  setTimezoneValue('');
                  setMessage({ type: '', text: '' });
                }}
                required
              >
                <option value="timezone">Timezone (e.g., +05:30, -08:00)</option>
                <option value="timezoneMinutes">Timezone in Minutes (e.g., 60 for +1:00)</option>
                <option value="timezoneQuarterHours">Timezone in Quarter Hours (e.g., 4 for +1:00)</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="timezone-value">
                {inputMethod === 'timezone' && 'Timezone (Format: +HH:MM or -HH:MM)'}
                {inputMethod === 'timezoneMinutes' && 'Timezone in Minutes (e.g., 60 for +1:00, -480 for -8:00)'}
                {inputMethod === 'timezoneQuarterHours' && 'Timezone in Quarter Hours (e.g., 4 for +1:00, -32 for -8:00)'}
                <span className="required">*</span>
              </label>
              <input
                id="timezone-value"
                type="text"
                value={timezoneValue}
                onChange={e => setTimezoneValue(e.target.value)}
                placeholder={
                  inputMethod === 'timezone' ? '+05:30' :
                  inputMethod === 'timezoneMinutes' ? '60' :
                  '4'
                }
                required
              />
              <small className="help-text">
                {inputMethod === 'timezone' && 'Example: +05:30 (IST), -08:00 (PST), +00:00 (UTC)'}
                {inputMethod === 'timezoneMinutes' && 'Example: 60 = +1:00, -480 = -8:00, 330 = +5:30'}
                {inputMethod === 'timezoneQuarterHours' && 'Example: 4 = +1:00 (4 × 15 min), -32 = -8:00, 22 = +5:30'}
              </small>
            </div>

            {message.text && (
              <div className={message.type === 'error' ? 'error-message' : 'success-message'}>
                {message.text}
              </div>
            )}

            <div className="form-actions">
              <button type="submit" className="btn-submit" disabled={submitting}>
                {submitting ? 'Setting Timezone...' : 'Set Timezone'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

function DeviceManager() {
  const [sim, setSim] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [customer, setCustomer] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState('details');
  const [deviceStatus, setDeviceStatus] = useState(null);

  // Helper function to get device status color
  function getDeviceStatusColor(status) {
    if (!status) return 'device-status-red';
    if (status.available === true) return 'device-status-green';
    if (status.online === false && status.lastSeenAgeSeconds < 1800) return 'device-status-yellow';
    return 'device-status-red';
  }

  // Helper function to get device status text
  function getDeviceStatusText(status) {
    if (!status) return 'Unknown';
    if (status.available === true) return 'Available';
    if (status.online === true) return 'Online';
    if (status.online === false) {
      const minutes = Math.floor(status.lastSeenAgeSeconds / 60);
      if (minutes < 30) return `Offline (${minutes}m ago)`;
      return `Offline (${Math.floor(minutes / 60)}h ${minutes % 60}m ago)`;
    }
    return 'Unknown';
  }

  // Fetch device status
  async function fetchDeviceStatus(deviceId) {
    if (!deviceId) return null;
    try {
      const resp = await fetch(`${API_BASE}/devices/status`, { method: 'GET', mode: 'cors' });
      if (!resp.ok) return null;
      const data = await resp.json();
      const statuses = Array.isArray(data) ? data : [];
      return statuses.find(s => s.deviceId === deviceId.toString()) || null;
    } catch (err) {
      console.error('Error fetching device status:', err);
      return null;
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setCustomer(null);
    setDeviceStatus(null);
    setActiveSubTab('details');
    try {
      const url = `${API_BASE}/devices/search?simCard=${encodeURIComponent(sim.trim())}`;
      const resp = await fetch(url, { method: 'GET', mode: 'cors' });
      const text = await resp.text();
      if (!resp.ok) throw new Error(`Search failed (${resp.status}) ${resp.statusText}: ${text || 'No response body'}`);
      const data = text ? JSON.parse(text) : null;
      const found = Array.isArray(data) ? data[0] : data;
      if (!found) {
        setError('No customer found with the provided details.');
        return;
      }
      setCustomer(found || null);
      
      // Fetch device status if deviceId is available
      if (found.deviceId) {
        const status = await fetchDeviceStatus(found.deviceId);
        setDeviceStatus(status);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const subTabs = [
    { id: 'details', label: 'Customer Details' },
    { id: 'timezone', label: 'Time Zone' },
    { id: 'device-status', label: 'Device Status' }
  ];

  return (
    <section className="content-section active">
      <h2>Device Manager</h2>
      <div className="form-section">
        <h3>Search Customer</h3>
        <form className="device-search-form" onSubmit={onSubmit}>
          <div className="search-grid">
            <div className="form-group">
              <label htmlFor="search-sim">SIM Card Number <span className="required">*</span></label>
              <input id="search-sim" value={sim} onChange={e => setSim(e.target.value)} required />
            </div>
            <div className="form-group">
              <button type="submit" className="btn-submit-search" disabled={loading}>{loading ? 'Searching...' : 'Submit'}</button>
            </div>
          </div>
        </form>
      </div>

      <div className="device-manager-tabs">
        <div className="sub-tabs">
          {subTabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`sub-tab-btn ${activeSubTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveSubTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="sub-tab-content">
          {activeSubTab === 'device-status' && <DeviceStatusTab />}
          
          {customer && activeSubTab === 'details' && (
            <div className="form-section">
              <h3>Customer Details</h3>
              <div id="customer-details-display">
                  <div className="detail-item">
                    <strong>Name</strong>
                    <span className="device-status-text">
                      {deviceStatus && (
                        <span className={`device-status-indicator ${getDeviceStatusColor(deviceStatus)}`}></span>
                      )}
                      {customer.name}
                    </span>
                  </div>
                  <div className="detail-item"><strong>Date of Birth</strong><span>{customer.dob}</span></div>
                  <div className="detail-item"><strong>Device ID</strong><span>{customer.deviceId}</span></div>
                  <div className="detail-item">
                    <strong>Device Status</strong>
                    <span className="device-status-text">
                      {deviceStatus ? (
                        <>
                          <span className={`device-status-indicator ${getDeviceStatusColor(deviceStatus)}`}></span>
                          {getDeviceStatusText(deviceStatus)}
                        </>
                      ) : (
                        <span className="device-status-text">
                          <span className="device-status-indicator device-status-red"></span>
                          Status Unknown
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="detail-item"><strong>SIM Card Number</strong><span>{customer.simCard}</span></div>
                  <div className="detail-item"><strong>Contact Number</strong><span>{customer.contactNumber}</span></div>
                  <div className="detail-item full-width"><strong>Address</strong><span>{customer.address}</span></div>
                  {Array.isArray(customer.familyMembers) && customer.familyMembers.length > 0 && (
                    <div className="detail-item full-width">
                      <strong>Family Members</strong>
                      <div className="family-members-list">
                        {customer.familyMembers.map((m, i) => (
                          <div key={i} className="family-member-item">
                            <strong>Family Member {i + 1}</strong>
                            <div style={{ marginTop: 10 }}>
                              <div><strong>Name:</strong> {m.name}</div>
                              <div><strong>DOB:</strong> {m.dob}</div>
                              <div><strong>Relation:</strong> {m.relation}</div>
                              <div><strong>Contact:</strong> {m.contactNumber}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

          {customer && activeSubTab === 'timezone' && <TimeZoneTab customer={customer} />}
        </div>
      </div>

      {error && !customer && (
        <div className="search-results">
          <div className="form-section">
            <div className="no-results">{error}</div>
          </div>
        </div>
      )}

      <div className="device-actions">
        <button type="button" className="device-action-btn">Geo-Fence Settings</button>
        <button type="button" className="device-action-btn">Location Data</button>
        <button type="button" className="device-action-btn">Working Mode</button>
      </div>
    </section>
  );
}

function Registration() {
  const empty = useMemo(() => ({ name: '', dob: '', deviceId: '', simCard: '', contactNumber: '', address: '' }), []);
  const [form, setForm] = useState(empty);
  const [families, setFamilies] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  function updateField(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  function addFamily() {
    setFamilies(prev => [...prev, { name: '', dob: '', relation: '', contactNumber: '' }]);
  }

  function removeFamily(index) {
    setFamilies(prev => prev.filter((_, i) => i !== index));
  }

  function updateFamily(index, field, value) {
    setFamilies(prev => prev.map((f, i) => i === index ? { ...f, [field]: value } : f));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    const payload = { ...form, familyMembers: families };
    try {
      const resp = await fetch(`${API_BASE}/devices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        mode: 'cors'
      });
      const text = await resp.text();
      if (!resp.ok) throw new Error(`Save failed (${resp.status}) ${resp.statusText}: ${text || 'No response body'}`);
      alert('Customer registration submitted successfully!');
      setForm(empty);
      setFamilies([]);
    } catch (err) {
      console.error('POST /devices error:', err);
      alert(`Failed to submit registration: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="content-section active">
      <h2>Customer Registration</h2>
      <form className="registration-form" onSubmit={onSubmit}>
        <div className="form-section">
          <h3>Customer Information</h3>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="name">Name <span className="required">*</span></label>
              <input id="name" value={form.name} onChange={e => updateField('name', e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="dob">Date of Birth <span className="required">*</span></label>
              <input type="date" id="dob" value={form.dob} onChange={e => updateField('dob', e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="device-id">Device ID <span className="required">*</span></label>
              <input id="device-id" value={form.deviceId} onChange={e => updateField('deviceId', e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="sim-card">SIM Card Number <span className="required">*</span></label>
              <input id="sim-card" value={form.simCard} onChange={e => updateField('simCard', e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="contact-number">Contact Number <span className="required">*</span></label>
              <input id="contact-number" value={form.contactNumber} onChange={e => updateField('contactNumber', e.target.value)} required />
            </div>
            <div className="form-group full-width">
              <label htmlFor="address">Address <span className="required">*</span></label>
              <textarea id="address" rows={3} value={form.address} onChange={e => updateField('address', e.target.value)} required />
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="section-header">
            <h3>Family Members</h3>
            <button type="button" className="btn-add" onClick={addFamily}>Add Family Member</button>
          </div>
          <div>
            {families.map((f, i) => (
              <div key={i} className="family-member-card">
                <div className="family-member-header">
                  <h4>Family Member {i + 1}</h4>
                  <button type="button" className="btn-remove" onClick={() => removeFamily(i)}>Remove</button>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Name <span className="required">*</span></label>
                    <input value={f.name} onChange={e => updateFamily(i, 'name', e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label>Date of Birth <span className="required">*</span></label>
                    <input type="date" value={f.dob} onChange={e => updateFamily(i, 'dob', e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label>Relation <span className="required">*</span></label>
                    <input value={f.relation} onChange={e => updateFamily(i, 'relation', e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label>Contact Number <span className="required">*</span></label>
                    <input value={f.contactNumber} onChange={e => updateFamily(i, 'contactNumber', e.target.value)} required />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn-submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit'}</button>
        </div>
      </form>
    </section>
  );
}

function App() {
  const [tab, setTab] = useState('home');
  return (
    <div className="container">
      <header className="logo-section">
        <img src="logo.png" alt="G-nee Logo" className="logo" onError={e => { e.currentTarget.style.display='none'; }} />
      </header>
      <Nav current={tab} onChange={setTab} />
      <main className="content-area">
        {tab === 'home' && <Home />}
        {tab === 'device-manager' && <DeviceManager />}
        {tab === 'customer-registration' && <Registration />}
        {tab === 'profile-manager' && (
          <section className="content-section active"><h2>Profile Manager</h2><p>Profile management functionality will be available here.</p></section>
        )}
        {tab === 'app-settings' && (
          <section className="content-section active"><h2>App Settings</h2><p>Application settings will be available here.</p></section>
        )}
      </main>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);


