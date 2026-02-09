// Navigation functionality
document.addEventListener('DOMContentLoaded', function() {
    const navButtons = document.querySelectorAll('.nav-btn');
    const contentSections = document.querySelectorAll('.content-section');
    const API_BASE = 'http://ec2-98-92-120-126.compute-1.amazonaws.com:8080/api';
  
    // Handle navigation button clicks
    navButtons.forEach(button => {
        button.addEventListener('click', function() {
            const targetSection = this.getAttribute('data-section');

            // Remove active class from all buttons and sections
            navButtons.forEach(btn => btn.classList.remove('active'));
            contentSections.forEach(section => section.classList.remove('active'));

            // Add active class to clicked button and corresponding section
            this.classList.add('active');
            document.getElementById(targetSection).classList.add('active');
        });
    });

    // Family Members functionality
    const addFamilyMemberBtn = document.getElementById('add-family-member-btn');
    const familyMembersContainer = document.getElementById('family-members-container');
    let familyMemberCount = 0;

    addFamilyMemberBtn.addEventListener('click', function() {
        familyMemberCount++;
        const familyMemberCard = createFamilyMemberCard(familyMemberCount);
        familyMembersContainer.appendChild(familyMemberCard);
    });

    function createFamilyMemberCard(index) {
        const card = document.createElement('div');
        card.className = 'family-member-card';
        card.innerHTML = `
            <div class="family-member-header">
                <h4>Family Member ${index}</h4>
                <button type="button" class="btn-remove" onclick="removeFamilyMember(this)">Remove</button>
            </div>
            <div class="form-grid">
                <div class="form-group">
                    <label for="family-name-${index}">Name <span class="required">*</span></label>
                    <input type="text" id="family-name-${index}" name="family-name-${index}" data-field="name" required>
                </div>
                <div class="form-group">
                    <label for="family-relation-${index}">Relation <span class="required">*</span></label>
                    <input type="text" id="family-relation-${index}" name="family-relation-${index}" data-field="relation" required>
                </div>
                <div class="form-group">
                    <label for="family-dob-${index}">Date of Birth <span class="required">*</span></label>
                    <input type="date" id="family-dob-${index}" name="family-dob-${index}" data-field="dateOfBirth" required>
                </div>
                <div class="form-group">
                    <label for="family-contact-${index}">Contact Number <span class="required">*</span></label>
                    <input type="tel" id="family-contact-${index}" name="family-contact-${index}" data-field="contactNumber" required>
                </div>
            </div>
        `;
        return card;
    }

    // Remove family member function (needs to be global for onclick)
    window.removeFamilyMember = function(button) {
        const card = button.closest('.family-member-card');
        card.remove();
    };

    // Form submission
    const registrationForm = document.getElementById('customer-registration-form');
    registrationForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
   // Collect main customer data - matching backend schema (snake_case)
        const customerData = {
            device_id: document.getElementById('id').value,
            name: document.getElementById('name').value,
            date_of_birth: document.getElementById('dateOfBirth').value,
            private_number: document.getElementById('privateNumber').value,
            address: document.getElementById('address').value,
            customer_number: document.getElementById('customerNumber').value,
            username: document.getElementById('username').value,
            password: document.getElementById('password').value
        };

        // Collect family members data with new schema
        const familyCards = document.querySelectorAll('.family-member-card');
        const familyMembersData = [];
        familyCards.forEach((card) => {
            // Use data-field attributes to correctly map fields to schema
            const nameInput = card.querySelector('[data-field="name"]');
            const relationInput = card.querySelector('[data-field="relation"]');
            const dobInput = card.querySelector('[data-field="dateOfBirth"]');
            const contactInput = card.querySelector('[data-field="contactNumber"]');
            
            const familyData = {
                device_id: customerData.device_id, // Use customer's device_id
                name: nameInput?.value.trim() || '',
                relation: relationInput?.value.trim() || '',
                date_of_birth: dobInput?.value || '',
                contact_number: contactInput?.value.trim() || ''
            };
            
            // Only add if at least name is provided
            if (familyData.name) {
                familyMembersData.push(familyData);
            }
        });

        try {
            // First, create the customer/device
            const resp = await fetch(`${API_BASE}/devices`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(customerData),
                mode: 'cors'
            });

            const responseText = await resp.text().catch(() => '');
            if (!resp.ok) {
                throw new Error(`Save failed (${resp.status}) ${resp.statusText || ''}: ${responseText || 'No response body'}`);
            }

            // If customer created successfully, now add family members
            if (familyMembersData.length > 0) {
                const deviceId = customerData.device_id;
                const familyMembersUrl = `${API_BASE}/devices/${deviceId}/family-members`;
                
                // Post each family member
                const familyMemberPromises = familyMembersData.map(familyMember => 
                    fetch(familyMembersUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(familyMember),
                        mode: 'cors'
                    })
                );

                const familyResults = await Promise.all(familyMemberPromises);
                
                // Check if any family member creation failed
                const failedFamilyMembers = familyResults.filter(r => !r.ok);
                if (failedFamilyMembers.length > 0) {
                    console.warn('Some family members failed to save:', failedFamilyMembers);
                }
            }

            alert('Customer registration submitted successfully!');
            // registrationForm.reset();
            // familyMembersContainer.innerHTML = '';
            // familyMemberCount = 0;
        } catch (err) {
            console.error('POST /devices error:', err);
            alert(`Failed to submit registration: ${err.message}`);
        }
    });

    // Device Manager - Search functionality
    const deviceSearchForm = document.getElementById('device-search-form');
    const searchResults = document.getElementById('search-results');
    const customerDetailsDisplay = document.getElementById('customer-details-display');

    deviceSearchForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        // Get all search fields
        const searchName = document.getElementById('search-name').value.trim();
        const searchDob = document.getElementById('search-dob').value;
        const searchPrivateNumber = document.getElementById('search-sim').value.trim();

        // Format DOB to YYYY-MM-DD if needed
        let formattedDob = searchDob;
        if (searchDob && !/^\d{4}-\d{2}-\d{2}$/.test(searchDob)) {
            // Try to parse DD-MM-YYYY or other formats
            const dateParts = searchDob.split('-');
            if (dateParts.length === 3 && dateParts[0].length === 2) {
                // DD-MM-YYYY format
                formattedDob = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;
            }
        }

        try {
            // Build query parameters with all fields (using snake_case to match backend schema)
            const params = new URLSearchParams();
            if (searchName) params.append('name', searchName);
            if (formattedDob) params.append('date_of_birth', formattedDob);
            if (searchPrivateNumber) params.append('private_number', searchPrivateNumber);

            // Try different endpoint variations
            let url = `${API_BASE}/devices?${params.toString()}`;
            
            // Log the request URL for debugging
            console.log('Search API Request URL:', url);
            
            let resp;
            try {
                resp = await fetch(url, { 
                    method: 'GET', 
                    mode: 'cors',
                    headers: {
                        'Accept': 'application/json'
                    }
                });
            } catch (fetchError) {
                // Handle network errors (CORS, connection refused, etc.)
                console.error('Network error during fetch:', fetchError);
                let errorMessage = 'Failed to connect to the server. ';
                
                if (fetchError.message.includes('Failed to fetch') || fetchError.message.includes('NetworkError')) {
                    errorMessage += 'Possible causes:\n';
                    errorMessage += '1. The server may be down or unreachable\n';
                    errorMessage += '2. CORS (Cross-Origin) policy may be blocking the request\n';
                    errorMessage += '3. Network connectivity issues\n';
                    errorMessage += `\nPlease check:\n- Server URL: ${API_BASE}\n- Network connection\n- Browser console for CORS errors`;
                } else {
                    errorMessage += fetchError.message;
                }
                
                customerDetailsDisplay.innerHTML = `<div class="no-results" style="color: #c33; white-space: pre-line;">${errorMessage}</div>`;
                searchResults.style.display = 'block';
                return;
            }
            
            const responseText = await resp.text().catch(() => '');
            if (!resp.ok) {
                throw new Error(`Search failed (${resp.status}) ${resp.statusText || ''}: ${responseText || 'No response body'}`);
            }

            const data = responseText ? JSON.parse(responseText) : null;
            
            // Log the API response for debugging
            console.log('Search API Response:', data);
            
            let foundCustomer = Array.isArray(data) ? data[0] : data;

            // If array, try to find exact match
            if (Array.isArray(data) && data.length > 0) {
                foundCustomer = data.find(customer => {
                    const nameMatch = !searchName || customer.name?.toLowerCase().includes(searchName.toLowerCase());
                    // Handle both snake_case and camelCase for backward compatibility
                    const customerDob = customer.date_of_birth || customer.dateOfBirth || customer.dob;
                    const dobMatch = !formattedDob || customerDob === formattedDob;
                    const customerPrivateNumber = customer.private_number || customer.privateNumber || customer.contactNumber;
                    const privateNumberMatch = !searchPrivateNumber || customerPrivateNumber === searchPrivateNumber;
                    return nameMatch && dobMatch && privateNumberMatch;
                }) || data[0]; // Fallback to first result if no exact match
            }

            if (foundCustomer) {
                // Validate the result matches search criteria
                const nameMatch = !searchName || foundCustomer.name?.toLowerCase().includes(searchName.toLowerCase());
                // Handle both snake_case and camelCase for backward compatibility
                const customerDob = foundCustomer.date_of_birth || foundCustomer.dateOfBirth || foundCustomer.dob;
                const dobMatch = !formattedDob || customerDob === formattedDob;
                const customerPrivateNumber = foundCustomer.private_number || foundCustomer.privateNumber || foundCustomer.contactNumber;
                const privateNumberMatch = !searchPrivateNumber || customerPrivateNumber === searchPrivateNumber;

                if (!nameMatch || !dobMatch || !privateNumberMatch) {
                    const foundDob = foundCustomer.date_of_birth || foundCustomer.dateOfBirth || foundCustomer.dob;
                    const foundPrivateNumber = foundCustomer.private_number || foundCustomer.privateNumber || foundCustomer.contactNumber;
                    customerDetailsDisplay.innerHTML = `
                        <div class="no-results">
                            <p>Warning: The returned customer does not match all search criteria.</p>
                            <p>Search: Name="${searchName}", DOB="${formattedDob}", Private Number="${searchPrivateNumber}"</p>
                            <p>Found: Name="${foundCustomer.name}", DOB="${foundDob}", Private Number="${foundPrivateNumber}"</p>
                        </div>
                    `;
                    searchResults.style.display = 'block';
                } else {
                    displayCustomerDetails(foundCustomer);
                    searchResults.style.display = 'block';
                }
            } else {
                customerDetailsDisplay.innerHTML = '<div class="no-results">No customer found with the provided details.</div>';
                searchResults.style.display = 'block';
            }
        } catch (err) {
            console.error('GET /devices/search error:', err);
            console.error('Error details:', {
                message: err.message,
                stack: err.stack,
                name: err.name
            });
            
            let errorMessage = err.message;
            if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
                errorMessage = 'Failed to connect to the server.\n\nPossible causes:\n';
                errorMessage += '1. The server may be down or unreachable\n';
                errorMessage += '2. CORS (Cross-Origin) policy may be blocking the request\n';
                errorMessage += '3. Network connectivity issues\n';
                errorMessage += `\nServer URL: ${API_BASE}\n\nPlease check your network connection and browser console for more details.`;
            }
            
            customerDetailsDisplay.innerHTML = `<div class="no-results" style="color: #c33; white-space: pre-line;">${errorMessage}</div>`;
            searchResults.style.display = 'block';
        }
    });

    // Function to format date to YYYY-MM-DD format
    function formatDateToYYYYMMDD(dateString) {
        if (!dateString) return '';
        
        // If already in YYYY-MM-DD format, return as is
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
            return dateString;
        }
        
        // Try to parse and format the date
        const date = new Date(dateString);
        if (isNaN(date.getTime())) {
            return dateString; // Return original if invalid
        }
        
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        
        return `${year}-${month}-${day}`;
    }

    function displayCustomerDetails(customer) {
        // Handle both snake_case (backend schema) and camelCase (for backward compatibility)
        const deviceId = customer.device_id || customer.id || customer.deviceId || 'N/A';
        const dateOfBirth = customer.date_of_birth || customer.dateOfBirth || customer.dob;
        const privateNumber = customer.private_number || customer.privateNumber || customer.contactNumber || 'N/A';
        const customerNumber = customer.customer_number || customer.customerNumber || 'N/A';
        
        let html = `
            <div class="detail-item">
                <strong>Name</strong>
                <span>${customer.name || 'N/A'}</span>
            </div>
            <div class="detail-item">
                <strong>Date of Birth</strong>
                <span>${formatDateToYYYYMMDD(dateOfBirth)}</span>
            </div>
            <div class="detail-item">
                <strong>Device ID</strong>
                <span>${deviceId}</span>
            </div>
            <div class="detail-item">
                <strong>Private Number</strong>
                <span>${privateNumber}</span>
            </div>
            <div class="detail-item">
                <strong>Customer Number</strong>
                <span>${customerNumber}</span>
            </div>
            <div class="detail-item">
                <strong>Username</strong>
                <span>${customer.username || 'N/A'}</span>
            </div>
            <div class="detail-item full-width">
                <strong>Address</strong>
                <span>${customer.address || 'N/A'}</span>
            </div>
            <div class="detail-item full-width">
                <strong>Family Members</strong>
                <div id="family-members-display" style="margin-top: 10px;">
                    <p style="color: #666;">Loading family members...</p>
                </div>
            </div>
        `;

        customerDetailsDisplay.innerHTML = html;

        // Update Geo-Fence forms with device ID
        const deviceIdForGeo = customer.device_id || customer.id || customer.deviceId || '';
        updateGeoDeviceField(deviceIdForGeo);

        // Load family members for this customer using device_id
        if (deviceIdForGeo && deviceIdForGeo !== 'N/A') {
            loadFamilyMembers(deviceIdForGeo);
        } else {
            const familyDisplay = document.getElementById('family-members-display');
            if (familyDisplay) {
                familyDisplay.innerHTML = '<p style="color: #666;">Device ID not available to load family members.</p>';
            }
        }
    }

   // Replace the existing function with this dynamic DOM lookup version
function updateGeoDeviceField(deviceId) {
    const geoInput = document.getElementById('get-geo-device');
    const wmInput = document.getElementById('get-wm-device');
    if (geoInput) geoInput.value = deviceId || '';
    if (wmInput) wmInput.value = deviceId || '';
}
    

    // Function to display family members (reusable)
    function displayFamilyMembers(membersArray, customerDeviceId) {
        const familyMembersDisplay = document.getElementById('family-members-display');
        if (!familyMembersDisplay) return;

        if (!membersArray || membersArray.length === 0) {
            familyMembersDisplay.innerHTML = '<p style="color: #666;">No family members registered.</p>';
            return;
        }

        // Filter family members to only include those belonging to the searched customer by device_id
        let relevantMembers = membersArray;
        if (customerDeviceId) {
            relevantMembers = membersArray.filter(member => {
                // Handle both snake_case (backend schema) and camelCase for backward compatibility
                const memberDeviceId = member.device_id || member.deviceId || member.customerId || member.customer_id;
                // Only include family members that match the customer's device_id
                return memberDeviceId === customerDeviceId;
            });
        }

        if (relevantMembers.length === 0) {
            familyMembersDisplay.innerHTML = '<p style="color: #666;">No family members registered for this customer.</p>';
            return;
        }

        let familyHtml = '<div class="family-members-list">';
        relevantMembers.forEach((member, index) => {
            // Handle both snake_case (backend schema) and camelCase (for backward compatibility)
            const memberId = member.familyMemberId || member.id || index + 1;
            const memberName = member.name || 'N/A';
            const memberDob = member.date_of_birth || member.dateOfBirth || member.dob || 'N/A';
            const memberRelation = member.relation || 'N/A';
            const memberContact = member.contact_number || member.contactNumber || member.contact || 'N/A';
            
            familyHtml += `
                <div class="family-member-item">
                    <strong>Family Member ${index + 1} (ID: ${memberId})</strong>
                    <div style="margin-top: 10px;">
                        <div><strong>Name:</strong> ${memberName}</div>
                        <div><strong>DOB:</strong> ${formatDateToYYYYMMDD(memberDob)}</div>
                        <div><strong>Relation:</strong> ${memberRelation}</div>
                        <div><strong>Contact:</strong> ${memberContact}</div>
                    </div>
                </div>
            `;
        });
        familyHtml += '</div>';
        familyMembersDisplay.innerHTML = familyHtml;
    }

    function showGeoResult(element, message, type = 'success') {
        if (!element) return;
        element.textContent = message;
        element.className = `geo-result ${type}`;
        element.style.display = 'block';
    }

    function clearGeoResult(element) {
        if (!element) return;
        element.textContent = '';
        element.className = 'geo-result';
        element.style.display = 'none';
    }

    async function populateSetGeoForm(deviceId, { showMessage = true } = {}) {
        // Use dynamic DOM lookups to avoid referencing consts before initialization
        const setGeofenceFormEl = document.getElementById('set-geofence-form');
        const setGeoResultEl = document.getElementById('set-geofence-result');
        const geoIndexInputEl = document.getElementById('geo-index');
        const geoRadiusInputEl = document.getElementById('geo-radius');
        const geoLatInputEl = document.getElementById('geo-lat');
        const geoLonInputEl = document.getElementById('geo-lon');
        const geoDetectInputEl = document.getElementById('geo-detect');
        
        if (!setGeofenceFormEl || !deviceId) {
            if (showMessage && setGeoResultEl) showGeoResult(setGeoResultEl, 'Device ID is required to load geo-fence data.', 'error');
            return;
        }

        try {
            if (showMessage && setGeoResultEl) showGeoResult(setGeoResultEl, 'Loading geo-fence configuration...', 'success');
            const url = `${API_BASE}/geofences/${deviceId}`;
            const resp = await fetch(url, { method: 'GET', mode: 'cors' });
            const responseText = await resp.text().catch(() => '');

            if (!resp.ok) {
                throw new Error(`Failed to load geo-fence (${resp.status}): ${responseText || 'No response body'}`);
            }

            let data = null;
            if (responseText) {
                try {
                    data = JSON.parse(responseText);
                } catch (parseError) {
                    console.warn('Unable to parse geo-fence configuration response as JSON:', parseError, responseText);
                }
            }
            if (data) {
                if (typeof data.index !== 'undefined' && geoIndexInputEl) geoIndexInputEl.value = data.index;
                if (typeof data.radius !== 'undefined' && geoRadiusInputEl) geoRadiusInputEl.value = data.radius;
                if (typeof data.lat !== 'undefined' && geoLatInputEl) geoLatInputEl.value = data.lat;
                if (typeof data.lon !== 'undefined' && geoLonInputEl) geoLonInputEl.value = data.lon;
                if (typeof data.detectIntervalSec !== 'undefined' && geoDetectInputEl) geoDetectInputEl.value = data.detectIntervalSec;
            }

            if (showMessage && setGeoResultEl) showGeoResult(setGeoResultEl, 'Geo-fence configuration loaded.', 'success');
        } catch (err) {
            console.error('Error loading geo-fence configuration:', err);
            if (setGeoResultEl) showGeoResult(setGeoResultEl, `Error loading geo-fence: ${err.message}`, 'error');
        }
    }

    function resetGeoOutput() {
        // Use dynamic DOM lookups to avoid referencing consts before initialization
        const geoOutputDeviceEl = document.getElementById('geo-output-device');
        const geoOutputRadiusEl = document.getElementById('geo-output-radius');
        const geoOutputLatEl = document.getElementById('geo-output-lat');
        const geoOutputLonEl = document.getElementById('geo-output-lon');
        const geoOutputDetectEl = document.getElementById('geo-output-detect');
        const geoOutputEnabledEl = document.getElementById('geo-output-enabled');
        const getGeoResultEl = document.getElementById('get-geofence-result');
        
        if (geoOutputDeviceEl) geoOutputDeviceEl.textContent = '-';
        if (geoOutputRadiusEl) geoOutputRadiusEl.textContent = '-';
        if (geoOutputLatEl) geoOutputLatEl.textContent = '-';
        if (geoOutputLonEl) geoOutputLonEl.textContent = '-';
        if (geoOutputDetectEl) geoOutputDetectEl.textContent = '-';
        if (geoOutputEnabledEl) geoOutputEnabledEl.textContent = '-';
        if (getGeoResultEl) clearGeoResult(getGeoResultEl);
    }

    // Reusable function to fetch and display geo-fence data
    async function fetchAndDisplayGeoFence(deviceId, showMessage = true) {
        const getGeoResultEl = document.getElementById('get-geofence-result');
        const geoOutputDeviceEl = document.getElementById('geo-output-device');
        const geoOutputRadiusEl = document.getElementById('geo-output-radius');
        const geoOutputLatEl = document.getElementById('geo-output-lat');
        const geoOutputLonEl = document.getElementById('geo-output-lon');
        const geoOutputDetectEl = document.getElementById('geo-output-detect');
        const geoOutputEnabledEl = document.getElementById('geo-output-enabled');
        
        if (!deviceId) {
            if (showMessage && getGeoResultEl) showGeoResult(getGeoResultEl, 'Device ID not available.', 'error');
            resetGeoOutput();
            return;
        }
        
        if (showMessage && getGeoResultEl) showGeoResult(getGeoResultEl, 'Fetching geo-fence details...', 'success');
        
        try {
            const url = `${API_BASE}/geofences/${deviceId}/read`;
            const resp = await fetch(url, { method: 'GET', mode: 'cors' });
            const responseText = await resp.text().catch(() => '');
            
            if (!resp.ok) {
                throw new Error(`Failed to get geo-fence (${resp.status}): ${responseText || 'No response body'}`);
            }
            
            const data = responseText ? JSON.parse(responseText) : null;
            if (data) {
                if (geoOutputDeviceEl) geoOutputDeviceEl.textContent = data.deviceId || deviceId;
                if (geoOutputRadiusEl) geoOutputRadiusEl.textContent = typeof data.radius !== 'undefined' ? data.radius : '-';
                if (geoOutputLatEl) geoOutputLatEl.textContent = typeof data.lat !== 'undefined' ? data.lat : '-';
                if (geoOutputLonEl) geoOutputLonEl.textContent = typeof data.lon !== 'undefined' ? data.lon : '-';
                if (geoOutputDetectEl) geoOutputDetectEl.textContent = typeof data.detectIntervalSec !== 'undefined' ? data.detectIntervalSec : '-';
                if (geoOutputEnabledEl) geoOutputEnabledEl.textContent = typeof data.detectEnabled !== 'undefined' ? data.detectEnabled : '-';
            } else {
                resetGeoOutput();
            }
            
            if (showMessage && getGeoResultEl) showGeoResult(getGeoResultEl, 'Geo-fence retrieved successfully.', 'success');
        } catch (err) {
            console.error('Error fetching geo-fence:', err);
            resetGeoOutput();
            if (showMessage && getGeoResultEl) showGeoResult(getGeoResultEl, `Error fetching geo-fence: ${err.message}`, 'error');
        }
    }

    function prepareGeoFencePanel() {
        if (!geoFenceContent) return;

        // Use dynamic DOM lookup to avoid referencing consts before initialization
        const setGeoResultEl = document.getElementById('set-geofence-result');

        if (!currentCustomerData) {
            if (setGeoResultEl) showGeoResult(setGeoResultEl, 'Please search and select a customer first.', 'error');
            resetGeoOutput();
            updateGeoDeviceField('');
            return;
        }

        const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
        if (!deviceId) {
            if (setGeoResultEl) showGeoResult(setGeoResultEl, 'Device ID not available for selected customer.', 'error');
            resetGeoOutput();
            updateGeoDeviceField('');
            return;
        }

        if (setGeoResultEl) clearGeoResult(setGeoResultEl);
        updateGeoDeviceField(deviceId);
        resetGeoOutput();
        populateSetGeoForm(deviceId, { showMessage: true });
        
        // Automatically fetch and display current geo-fence data
        fetchAndDisplayGeoFence(deviceId, false);
    }

    // Reusable function to fetch and display working mode data
    async function fetchAndDisplayWorkingMode(deviceId, showMessage = true) {
        const getWMResultEl = document.getElementById('get-wm-result');
        const wmOutputDeviceEl = document.getElementById('wm-output-device');
        const wmOutputModeEl = document.getElementById('wm-output-mode');
        const wmOutputIntervalEl = document.getElementById('wm-output-interval');
        
        if (!deviceId) {
            if (showMessage && getWMResultEl) showGeoResult(getWMResultEl, 'Device ID not available.', 'error');
            return;
        }
        
        if (showMessage && getWMResultEl) showGeoResult(getWMResultEl, 'Fetching working mode...', 'success');
        
        try {
            const resp = await fetch(`${API_BASE}/workingmode/${deviceId}`, { method: 'GET', mode: 'cors' });
            const responseText = await resp.text().catch(() => '');
            
            if (!resp.ok) {
                throw new Error(`Failed to get working mode (${resp.status}): ${responseText || 'No response body'}`);
            }
            
            const data = responseText ? JSON.parse(responseText) : null;
            if (data) {
                if (wmOutputDeviceEl) wmOutputDeviceEl.textContent = data?.deviceId || deviceId;
                if (wmOutputModeEl) wmOutputModeEl.textContent = (typeof data?.mode !== 'undefined') ? data.mode : '-';
                if (wmOutputIntervalEl) wmOutputIntervalEl.textContent = (typeof data?.intervalSec !== 'undefined') ? data.intervalSec : '-';
            } else {
                if (wmOutputDeviceEl) wmOutputDeviceEl.textContent = '-';
                if (wmOutputModeEl) wmOutputModeEl.textContent = '-';
                if (wmOutputIntervalEl) wmOutputIntervalEl.textContent = '-';
            }
            
            if (showMessage && getWMResultEl) showGeoResult(getWMResultEl, 'Working mode retrieved successfully.', 'success');
        } catch (err) {
            console.error('Error fetching working mode:', err);
            if (wmOutputDeviceEl) wmOutputDeviceEl.textContent = '-';
            if (wmOutputModeEl) wmOutputModeEl.textContent = '-';
            if (wmOutputIntervalEl) wmOutputIntervalEl.textContent = '-';
            if (showMessage && getWMResultEl) showGeoResult(getWMResultEl, `Error fetching working mode: ${err.message}`, 'error');
        }
    }

    function prepareWorkingModePanel() {
        if (!workingModeContent) return;
        
        // Use dynamic DOM lookups to avoid referencing consts before initialization
        const setWMResultEl = document.getElementById('set-wm-result');
        const getWMResultEl = document.getElementById('get-wm-result');
        const getWMDeviceInputEl = document.getElementById('get-wm-device');
        const wmModeInputEl = document.getElementById('wm-mode');
        const wmIntervalInputEl = document.getElementById('wm-interval');
        
        if (!currentCustomerData) {
            if (setWMResultEl) showGeoResult(setWMResultEl, 'Please search and select a customer first.', 'error');
            if (getWMDeviceInputEl) getWMDeviceInputEl.value = '';
            return;
        }
        const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
        if (!deviceId) {
            if (setWMResultEl) showGeoResult(setWMResultEl, 'Device ID not available for selected customer.', 'error');
            if (getWMDeviceInputEl) getWMDeviceInputEl.value = '';
            return;
        }
        updateGeoDeviceField(deviceId);
        if (setWMResultEl) clearGeoResult(setWMResultEl);
        if (getWMResultEl) clearGeoResult(getWMResultEl);
        if (wmModeInputEl) wmModeInputEl.value = '';
        if (wmIntervalInputEl) wmIntervalInputEl.value = '';
        
        // Automatically fetch and display current working mode data
        fetchAndDisplayWorkingMode(deviceId, false);
    }

    function prepareHeartbeatPanel() {
        if (!heartbeatContent) return;
        
        // Use dynamic DOM lookups to avoid referencing consts before initialization
        const setHeartbeatResultEl = document.getElementById('set-heartbeat-result');
        const heartbeatSecondsInputEl = document.getElementById('heartbeat-seconds');
        
        if (!currentCustomerData) {
            if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, 'Please search and select a customer first.', 'error');
            if (heartbeatSecondsInputEl) heartbeatSecondsInputEl.value = '';
            return;
        }
        
        const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
        if (!deviceId) {
            if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, 'Device ID not available for selected customer.', 'error');
            if (heartbeatSecondsInputEl) heartbeatSecondsInputEl.value = '';
            return;
        }
        
        if (setHeartbeatResultEl) clearGeoResult(setHeartbeatResultEl);
        if (heartbeatSecondsInputEl) heartbeatSecondsInputEl.value = '';
    }

    function prepareOtaUpgradePanel() {
        if (!otaUpgradeContent) return;
        
        // Use dynamic DOM lookups to avoid referencing consts before initialization
        const otaUpgradeResultEl = document.getElementById('ota-upgrade-result');
        const otaUrl1El = document.getElementById('ota-url-1');
        const otaUrl2El = document.getElementById('ota-url-2');
        const otaUrl3El = document.getElementById('ota-url-3');
        const otaUrl4El = document.getElementById('ota-url-4');
        const otaOutputDeviceEl = document.getElementById('ota-output-device');
        const otaOutputSentEl = document.getElementById('ota-output-sent');
        const otaOutputUrlEl = document.getElementById('ota-output-url');
        const otaOutputSeqEl = document.getElementById('ota-output-seq');
        
        if (!currentCustomerData) {
            if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'Please search and select a customer first.', 'error');
            if (otaUrl1El) otaUrl1El.value = '';
            if (otaUrl2El) otaUrl2El.value = '';
            if (otaUrl3El) otaUrl3El.value = '';
            if (otaUrl4El) otaUrl4El.value = '';
            if (otaOutputDeviceEl) otaOutputDeviceEl.textContent = '-';
            if (otaOutputSentEl) otaOutputSentEl.textContent = '-';
            if (otaOutputUrlEl) otaOutputUrlEl.textContent = '-';
            if (otaOutputSeqEl) otaOutputSeqEl.textContent = '-';
            return;
        }
        
        const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
        if (!deviceId) {
            if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'Device ID not available for selected customer.', 'error');
            if (otaUrl1El) otaUrl1El.value = '';
            if (otaUrl2El) otaUrl2El.value = '';
            if (otaUrl3El) otaUrl3El.value = '';
            if (otaUrl4El) otaUrl4El.value = '';
            if (otaOutputDeviceEl) otaOutputDeviceEl.textContent = '-';
            if (otaOutputSentEl) otaOutputSentEl.textContent = '-';
            if (otaOutputUrlEl) otaOutputUrlEl.textContent = '-';
            if (otaOutputSeqEl) otaOutputSeqEl.textContent = '-';
            return;
        }
        
        if (otaUpgradeResultEl) clearGeoResult(otaUpgradeResultEl);
        if (otaUrl1El) otaUrl1El.value = '';
        if (otaUrl2El) otaUrl2El.value = '';
        if (otaUrl3El) otaUrl3El.value = '';
        if (otaUrl4El) otaUrl4El.value = '';
        if (otaOutputDeviceEl) otaOutputDeviceEl.textContent = '-';
        if (otaOutputSentEl) otaOutputSentEl.textContent = '-';
        if (otaOutputUrlEl) otaOutputUrlEl.textContent = '-';
        if (otaOutputSeqEl) otaOutputSeqEl.textContent = '-';
    }

    // Use dynamic DOM lookup for form
    const setWorkingModeFormEl = document.getElementById('set-workingmode-form');
    if (setWorkingModeFormEl) {
        setWorkingModeFormEl.addEventListener('submit', async function(e) {
            e.preventDefault();
            // Use dynamic DOM lookups to avoid referencing consts before initialization
            const setWMResultEl = document.getElementById('set-wm-result');
            const wmModeInputEl = document.getElementById('wm-mode');
            const wmIntervalInputEl = document.getElementById('wm-interval');
            
            if (!currentCustomerData) {
                if (setWMResultEl) showGeoResult(setWMResultEl, 'Please search and select a customer first.', 'error');
                return;
            }
            const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
            if (!deviceId) {
                if (setWMResultEl) showGeoResult(setWMResultEl, 'Device ID not available for selected customer.', 'error');
                return;
            }
            const payload = {
                mode: wmModeInputEl ? Number(wmModeInputEl.value) : undefined,
                intervalSec: wmIntervalInputEl ? Number(wmIntervalInputEl.value) : undefined
            };
            if (setWMResultEl) showGeoResult(setWMResultEl, 'Submitting working mode...', 'success');
            try {
                const resp = await fetch(`${API_BASE}/workingmode/${deviceId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    mode: 'cors'
                });
                const responseText = await resp.text().catch(() => '');
                if (!resp.ok) {
                    throw new Error(`Failed to set working mode (${resp.status}): ${responseText || 'No response body'}`);
                }
                const normalized = (responseText || '').toLowerCase();
                const errorKeywords = ['offline', 'no ack', 'fail', 'error'];
                const type = errorKeywords.some(k => normalized.includes(k)) ? 'error' : 'success';
                if (setWMResultEl) showGeoResult(setWMResultEl, responseText || 'Working mode set successfully.', type);
                
                // If successful, automatically refresh the get working mode data
                if (type === 'success') {
                    fetchAndDisplayWorkingMode(deviceId, false);
                }
            } catch (err) {
                console.error('Error setting working mode:', err);
                if (setWMResultEl) showGeoResult(setWMResultEl, `Error setting working mode: ${err.message}`, 'error');
            }
        });
    }

    // Use dynamic DOM lookup for form
    const getWorkingModeFormEl = document.getElementById('get-workingmode-form');
    if (getWorkingModeFormEl) {
        getWorkingModeFormEl.addEventListener('submit', async function(e) {
            e.preventDefault();
            if (!currentCustomerData) {
                const getWMResultEl = document.getElementById('get-wm-result');
                if (getWMResultEl) showGeoResult(getWMResultEl, 'Please search and select a customer first.', 'error');
                return;
            }
            const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
            if (!deviceId) {
                const getWMResultEl = document.getElementById('get-wm-result');
                if (getWMResultEl) showGeoResult(getWMResultEl, 'Device ID not available for selected customer.', 'error');
                return;
            }
            // Use the reusable function to fetch and display
            fetchAndDisplayWorkingMode(deviceId, true);
        });
    }

    // Heart Beat form submission
    const setHeartbeatFormEl = document.getElementById('set-heartbeat-form');
    if (setHeartbeatFormEl) {
        setHeartbeatFormEl.addEventListener('submit', async function(e) {
            e.preventDefault();
            // Use dynamic DOM lookups to avoid referencing consts before initialization
            const setHeartbeatResultEl = document.getElementById('set-heartbeat-result');
            const heartbeatSecondsInputEl = document.getElementById('heartbeat-seconds');
            
            if (!currentCustomerData) {
                if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, 'Please search and select a customer first.', 'error');
                return;
            }
            
            const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
            if (!deviceId) {
                if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, 'Device ID not available for selected customer.', 'error');
                return;
            }
            
            const seconds = heartbeatSecondsInputEl ? Number(heartbeatSecondsInputEl.value) : undefined;
            if (!seconds || seconds < 0) {
                if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, 'Please enter a valid number of seconds.', 'error');
                return;
            }
            
            const payload = { seconds: seconds };
            
            if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, 'Setting heart beat...', 'success');
            
            try {
                const resp = await fetch(`${API_BASE}/devices/${deviceId}/heartbeat`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    mode: 'cors'
                });
                
                const responseText = await resp.text().catch(() => '');
                
                if (!resp.ok) {
                    throw new Error(`Failed to set heart beat (${resp.status}): ${responseText || 'No response body'}`);
                }
                
                // Parse response and determine message type
                const normalized = (responseText || '').toLowerCase().trim();
                let message = responseText || 'Heart beat set successfully.';
                let type = 'success';
                
                // Check for specific error responses
                if (normalized.includes('device offline') || normalized.includes('offline')) {
                    message = 'device offline';
                    type = 'error';
                } else if (normalized.includes('no ack') || normalized.includes('no_ack') || normalized.includes('no ack from device')) {
                    message = 'no ACK from device';
                    type = 'error';
                } else if (normalized.includes('heartbeat set ok') || normalized.includes('ok') || normalized.includes('success')) {
                    message = 'heartbeat set OK';
                    type = 'success';
                }
                
                if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, message, type);
            } catch (err) {
                console.error('Error setting heart beat:', err);
                if (setHeartbeatResultEl) showGeoResult(setHeartbeatResultEl, `Error setting heart beat: ${err.message}`, 'error');
            }
        });
    }

    // OTA Upgrade form submission
    const otaUpgradeFormEl = document.getElementById('ota-upgrade-form');
    if (otaUpgradeFormEl) {
        otaUpgradeFormEl.addEventListener('submit', async function(e) {
            e.preventDefault();
            // Use dynamic DOM lookups to avoid referencing consts before initialization
            const otaUpgradeResultEl = document.getElementById('ota-upgrade-result');
            const otaUrl1El = document.getElementById('ota-url-1');
            const otaUrl2El = document.getElementById('ota-url-2');
            const otaUrl3El = document.getElementById('ota-url-3');
            const otaUrl4El = document.getElementById('ota-url-4');
            const otaOutputDeviceEl = document.getElementById('ota-output-device');
            const otaOutputSentEl = document.getElementById('ota-output-sent');
            const otaOutputUrlEl = document.getElementById('ota-output-url');
            const otaOutputSeqEl = document.getElementById('ota-output-seq');
            
            if (!currentCustomerData) {
                if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'Please search and select a customer first.', 'error');
                return;
            }
            
            const customerId = currentCustomerData.id;
            if (!customerId) {
                if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'Customer ID not available.', 'error');
                return;
            }
            
            // Get the first URL (required field)
            const url = otaUrl1El ? otaUrl1El.value.trim() : '';
            if (!url) {
                if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'Please enter a URL.', 'error');
                return;
            }
            
            const payload = { url: url };
            
            if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'Sending OTA upgrade request...', 'success');
            
            // Reset output fields
            if (otaOutputDeviceEl) otaOutputDeviceEl.textContent = '-';
            if (otaOutputSentEl) otaOutputSentEl.textContent = '-';
            if (otaOutputUrlEl) otaOutputUrlEl.textContent = '-';
            if (otaOutputSeqEl) otaOutputSeqEl.textContent = '-';
            
            try {
                const resp = await fetch(`${API_BASE}/ota/by-customer/${customerId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    mode: 'cors'
                });
                
                const responseText = await resp.text().catch(() => '');
                
                if (!resp.ok) {
                    throw new Error(`Failed to send OTA upgrade (${resp.status}): ${responseText || 'No response body'}`);
                }
                
                // Parse response
                let data = null;
                if (responseText) {
                    try {
                        data = JSON.parse(responseText);
                    } catch (parseError) {
                        console.warn('Unable to parse OTA upgrade response as JSON:', parseError, responseText);
                        // Try to extract data from plain text response
                        data = { message: responseText };
                    }
                }
                
                if (data) {
                    // Display the response data
                    if (otaOutputDeviceEl) otaOutputDeviceEl.textContent = data.deviceId || customerId || '-';
                    if (otaOutputSentEl) otaOutputSentEl.textContent = typeof data.sent !== 'undefined' ? String(data.sent) : '-';
                    if (otaOutputUrlEl) otaOutputUrlEl.textContent = data.url || url || '-';
                    if (otaOutputSeqEl) otaOutputSeqEl.textContent = typeof data.seq !== 'undefined' ? String(data.seq) : '-';
                    
                    if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'OTA upgrade request sent successfully.', 'success');
                } else {
                    if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, 'OTA upgrade request sent, but no response data received.', 'success');
                }
            } catch (err) {
                console.error('Error sending OTA upgrade:', err);
                if (otaUpgradeResultEl) showGeoResult(otaUpgradeResultEl, `Error sending OTA upgrade: ${err.message}`, 'error');
                // Reset output fields on error
                if (otaOutputDeviceEl) otaOutputDeviceEl.textContent = '-';
                if (otaOutputSentEl) otaOutputSentEl.textContent = '-';
                if (otaOutputUrlEl) otaOutputUrlEl.textContent = '-';
                if (otaOutputSeqEl) otaOutputSeqEl.textContent = '-';
            }
        });
    }

    // Function to load family members from API
    async function loadFamilyMembers(deviceId) {
        const familyMembersDisplay = document.getElementById('family-members-display');
        if (!familyMembersDisplay) return;

        try {
            // Try different endpoint variations
            let url = `${API_BASE}/devices/${deviceId}/family-members`;
            let resp = await fetch(url, { method: 'GET', mode: 'cors' });
            
            
            
            // If still 405, try POST with device_id in body (matching backend schema)
            if (resp.status === 405) {
                url = `${API_BASE}/devices/${deviceId}/family-members`;
                resp = await fetch(url, { 
                    method: 'POST', 
                    mode: 'cors', 
                    headers: { 'Content-Type': 'application/json' }, 
                    body: JSON.stringify({ device_id: deviceId }) 
                });
            }

            const responseText = await resp.text().catch(() => '');
            
            if (!resp.ok) {
                if (resp.status === 404) {
                    familyMembersDisplay.innerHTML = '<p style="color: #666;">No family members registered.</p>';
                    return;
                }
                // Log the error for debugging
                console.error('Family members API error:', resp.status, responseText);
                console.log('Tried URL:', url);
                familyMembersDisplay.innerHTML = `<p style="color: #c33;">Unable to load family members. Status: ${resp.status}. Please check if the endpoint supports GET method.</p>`;
                return;
            }

            const familyMembers = responseText ? JSON.parse(responseText) : null;
            
            // Handle both array and single object responses
            const membersArray = Array.isArray(familyMembers) ? familyMembers : (familyMembers ? [familyMembers] : []);

            // Pass deviceId to filter family members by device_id
            displayFamilyMembers(membersArray, deviceId);

        } catch (err) {
            console.error('Error loading family members:', err);
            familyMembersDisplay.innerHTML = `<p style="color: #c33;">Error loading family members: ${err.message}</p>`;
        }
    }

    // Store current customer data for use in action buttons
    let currentCustomerData = null;

    // Update displayCustomerDetails to store customer data
    const originalDisplayCustomerDetails = displayCustomerDetails;
    displayCustomerDetails = function(customer) {
        currentCustomerData = customer;
        originalDisplayCustomerDetails(customer);
    };

    // Device Manager - Action buttons
    const geoFenceBtn = document.getElementById('geo-fence-btn');
    const locationDataBtn = document.getElementById('location-data-btn');
    const workingModeBtn = document.getElementById('working-mode-btn');
    const heartbeatBtn = document.getElementById('heartbeat-btn');
    const otaUpgradeBtn = document.getElementById('ota-upgrade-btn');
    const geoFenceContent = document.getElementById('geo-fence-content');
    const locationDataContent = document.getElementById('location-data-content');
    const workingModeContent = document.getElementById('working-mode-content');
    const heartbeatContent = document.getElementById('heartbeat-content');
    const otaUpgradeContent = document.getElementById('ota-upgrade-content');

    const setGeofenceForm = document.getElementById('set-geofence-form');
    const refreshSetGeofenceBtn = document.getElementById('refresh-set-geofence');
    const setGeoResult = document.getElementById('set-geofence-result');
    const geoIndexInput = document.getElementById('geo-index');
    const geoRadiusInput = document.getElementById('geo-radius');
    const geoLatInput = document.getElementById('geo-lat');
    const geoLonInput = document.getElementById('geo-lon');
    const geoDetectInput = document.getElementById('geo-detect');

    const getGeofenceForm = document.getElementById('get-geofence-form');
    const getGeoDeviceInput = document.getElementById('get-geo-device');
    const getGeoResult = document.getElementById('get-geofence-result');
    const geoOutputDevice = document.getElementById('geo-output-device');
    const geoOutputRadius = document.getElementById('geo-output-radius');
    const geoOutputLat = document.getElementById('geo-output-lat');
    const geoOutputLon = document.getElementById('geo-output-lon');
    const geoOutputDetect = document.getElementById('geo-output-detect');
    const geoOutputEnabled = document.getElementById('geo-output-enabled');

    // Working Mode refs
    const setWorkingModeForm = document.getElementById('set-workingmode-form');
    const setWMResult = document.getElementById('set-wm-result');
    const wmModeInput = document.getElementById('wm-mode');
    const wmIntervalInput = document.getElementById('wm-interval');
    const getWorkingModeForm = document.getElementById('get-workingmode-form');
    const getWMDeviceInput = document.getElementById('get-wm-device');
    const getWMResult = document.getElementById('get-wm-result');
    const wmOutputDevice = document.getElementById('wm-output-device');
    const wmOutputMode = document.getElementById('wm-output-mode');
    const wmOutputInterval = document.getElementById('wm-output-interval');

    // Map variables removed - using direct maps URL instead

    if (refreshSetGeofenceBtn) {
        refreshSetGeofenceBtn.addEventListener('click', () => {
        if (!currentCustomerData) {
            showGeoResult(setGeoResult, 'Please search and select a customer first.', 'error');
            return;
        }
        const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
            if (!deviceId) {
                showGeoResult(setGeoResult, 'Device ID not available for selected customer.', 'error');
                return;
            }
            populateSetGeoForm(deviceId, { showMessage: true });
        });
    }

    // Use dynamic DOM lookup for form
    const setGeofenceFormEl = document.getElementById('set-geofence-form');
    if (setGeofenceFormEl) {
        setGeofenceFormEl.addEventListener('submit', async function(e) {
            e.preventDefault();
            // Use dynamic DOM lookups to avoid referencing consts before initialization
            const setGeoResultEl = document.getElementById('set-geofence-result');
            const geoIndexInputEl = document.getElementById('geo-index');
            const geoRadiusInputEl = document.getElementById('geo-radius');
            const geoLatInputEl = document.getElementById('geo-lat');
            const geoLonInputEl = document.getElementById('geo-lon');
            const geoDetectInputEl = document.getElementById('geo-detect');
            
        if (!currentCustomerData) {
            if (setGeoResultEl) showGeoResult(setGeoResultEl, 'Please search and select a customer first.', 'error');
            return;
        }

        const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
            if (!deviceId) {
                if (setGeoResultEl) showGeoResult(setGeoResultEl, 'Device ID not available for selected customer.', 'error');
                return;
            }

            const payload = {
                index: geoIndexInputEl ? Number(geoIndexInputEl.value) : undefined,
                radius: geoRadiusInputEl ? Number(geoRadiusInputEl.value) : undefined,
                lat: geoLatInputEl ? Number(geoLatInputEl.value) : undefined,
                lon: geoLonInputEl ? Number(geoLonInputEl.value) : undefined,
                detectIntervalSec: geoDetectInputEl ? Number(geoDetectInputEl.value) : undefined
            };

            if (setGeoResultEl) showGeoResult(setGeoResultEl, 'Submitting geo-fence settings...', 'success');

            try {
                const resp = await fetch(`${API_BASE}/geofences/${deviceId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    mode: 'cors'
                });

                const responseText = await resp.text().catch(() => '');

                if (!resp.ok) {
                    throw new Error(`Failed to set geo-fence (${resp.status}): ${responseText || 'No response body'}`);
                }

                const message = responseText || 'Geo-fence set successfully.';
                const normalizedMessage = message.toLowerCase();
                const errorKeywords = ['offline', 'no ack', 'fail', 'error'];
                const type = errorKeywords.some(keyword => normalizedMessage.includes(keyword)) ? 'error' : 'success';
                if (setGeoResultEl) showGeoResult(setGeoResultEl, message, type);

                if (type === 'success') {
                    populateSetGeoForm(deviceId, { showMessage: false });
                    // Automatically refresh the get geo-fence data
                    fetchAndDisplayGeoFence(deviceId, false);
                }
            } catch (err) {
                console.error('Error setting geo-fence:', err);
                if (setGeoResultEl) showGeoResult(setGeoResultEl, `Error setting geo-fence: ${err.message}`, 'error');
            }
        });
    }

    // Use dynamic DOM lookup for form
    const getGeofenceFormEl = document.getElementById('get-geofence-form');
    if (getGeofenceFormEl) {
        getGeofenceFormEl.addEventListener('submit', async function(e) {
            e.preventDefault();
            if (!currentCustomerData) {
                const getGeoResultEl = document.getElementById('get-geofence-result');
                if (getGeoResultEl) showGeoResult(getGeoResultEl, 'Please search and select a customer first.', 'error');
                resetGeoOutput();
                return;
            }

            const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
            if (!deviceId) {
                const getGeoResultEl = document.getElementById('get-geofence-result');
                if (getGeoResultEl) showGeoResult(getGeoResultEl, 'Device ID not available for selected customer.', 'error');
                resetGeoOutput();
                return;
            }

            // Use the reusable function to fetch and display
            fetchAndDisplayGeoFence(deviceId, true);
        });
    }

    // Location Data functionality
    locationDataBtn.addEventListener('click', async function() {
        // Remove active class from all buttons and hide all contents
        [geoFenceBtn, locationDataBtn, workingModeBtn, heartbeatBtn, otaUpgradeBtn].forEach(b => b.classList.remove('active'));
        [geoFenceContent, locationDataContent, workingModeContent, heartbeatContent, otaUpgradeContent].forEach(c => c.style.display = 'none');

        // Add active class to clicked button and show corresponding content
        this.classList.add('active');
        locationDataContent.style.display = 'block';

        // Check if we have customer data
        if (!currentCustomerData) {
            document.getElementById('location-error').style.display = 'block';
            document.getElementById('location-error').textContent = 'Please search for a customer first to get location data.';
            document.getElementById('location-info').style.display = 'none';
            return;
        }

        // Get deviceId - try device_id (backend schema) first, then fallback to id or deviceId
        const deviceId = currentCustomerData.device_id || currentCustomerData.id || currentCustomerData.deviceId;
        if (!deviceId) {
            document.getElementById('location-error').style.display = 'block';
            document.getElementById('location-error').textContent = 'Device ID not found in customer data.';
            document.getElementById('location-info').style.display = 'none';
            return;
        }

        // Hide error initially
        document.getElementById('location-error').style.display = 'none';
        document.getElementById('location-info').style.display = 'none';

        try {
            // Fetch location data from API
            const url = `${API_BASE}/location/locatedevice?deviceId=${encodeURIComponent(deviceId)}`;
            const resp = await fetch(url, { method: 'GET', mode: 'cors' });

            const responseText = await resp.text().catch(() => '');
            if (!resp.ok) {
                throw new Error(`Failed to fetch location (${resp.status}): ${responseText || 'No response body'}`);
            }

            const locationData = responseText ? JSON.parse(responseText) : null;
            
            if (!locationData) {
                throw new Error('No location data received');
            }

            // Log the full response for debugging
            console.log('Location API Response:', locationData);

            // Check if API returned a failure status
            if (locationData.status === 'fail' || locationData.status === 'error' || locationData.status === 'failed') {
                const errorMessage = locationData.message || locationData.error || 'Location data retrieval failed. The device may be offline or location data is not available.';
                throw new Error(errorMessage);
            }

            // Extract coordinates - try multiple field name variations
            const lat = locationData.latitude || 
                       locationData.lat || 
                       locationData.latitudeValue ||
                       locationData.latValue ||
                       (locationData.location && locationData.location.latitude) ||
                       (locationData.location && locationData.location.lat) ||
                       (locationData.coordinates && locationData.coordinates.latitude) ||
                       (locationData.coordinates && locationData.coordinates.lat) ||
                       (locationData.coords && locationData.coords.latitude) ||
                       (locationData.coords && locationData.coords.lat);

            const lng = locationData.longitude || 
                       locationData.lng || 
                       locationData.lon || 
                       locationData.long ||
                       locationData.longitudeValue ||
                       locationData.lngValue ||
                       (locationData.location && locationData.location.longitude) ||
                       (locationData.location && locationData.location.lng) ||
                       (locationData.location && locationData.location.lon) ||
                       (locationData.coordinates && locationData.coordinates.longitude) ||
                       (locationData.coordinates && locationData.coordinates.lng) ||
                       (locationData.coordinates && locationData.coordinates.lon) ||
                       (locationData.coords && locationData.coords.longitude) ||
                       (locationData.coords && locationData.coords.lng) ||
                       (locationData.coords && locationData.coords.lon);

            // Check if coordinates are in array format [lng, lat] or [lat, lng]
            let finalLat = lat;
            let finalLng = lng;
            
            if (!finalLat || !finalLng) {
                if (Array.isArray(locationData.coordinates) && locationData.coordinates.length >= 2) {
                    // Try [lng, lat] format (GeoJSON standard)
                    finalLng = locationData.coordinates[0];
                    finalLat = locationData.coordinates[1];
                } else if (Array.isArray(locationData.location) && locationData.location.length >= 2) {
                    finalLng = locationData.location[0];
                    finalLat = locationData.location[1];
                }
            }

            if (!finalLat || !finalLng || isNaN(parseFloat(finalLat)) || isNaN(parseFloat(finalLng))) {
                // If status is not explicitly fail but no coordinates found, show a helpful message
                if (locationData.status) {
                    throw new Error(`Location data unavailable. Status: ${locationData.status}`);
                }
                // Show the actual API response in the error for debugging
                const responsePreview = JSON.stringify(locationData, null, 2).substring(0, 500);
                throw new Error(`Invalid location coordinates. The API response does not contain valid coordinates. Response: ${responsePreview}...`);
            }

            // Display location info
            document.getElementById('location-details').innerHTML = `
                <p><strong>Device ID:</strong> ${deviceId}</p>
                <p><strong>Latitude:</strong> ${finalLat}</p>
                <p><strong>Longitude:</strong> ${finalLng}</p>
                ${locationData.address ? `<p><strong>Address:</strong> ${locationData.address}</p>` : ''}
                ${locationData.timestamp ? `<p><strong>Last Updated:</strong> ${new Date(locationData.timestamp).toLocaleString()}</p>` : ''}
            `;
            
            // Create Google Maps URL with coordinates
            const mapsUrl = `https://www.google.com/maps?q=${finalLat},${finalLng}`;
            const mapsLink = document.getElementById('open-maps-link');
            if (mapsLink) {
                mapsLink.href = mapsUrl;
                mapsLink.style.display = 'inline-block';
            }
            
            document.getElementById('location-info').style.display = 'block';

        } catch (err) {
            console.error('Location fetch error:', err);
            document.getElementById('location-error').style.display = 'block';
            document.getElementById('location-error').textContent = `Error: ${err.message}`;
            document.getElementById('location-info').style.display = 'none';
        }
    });

    // Other action buttons
    geoFenceBtn.addEventListener('click', function() {
        [geoFenceBtn, locationDataBtn, workingModeBtn, heartbeatBtn, otaUpgradeBtn].forEach(b => b.classList.remove('active'));
        [geoFenceContent, locationDataContent, workingModeContent, heartbeatContent, otaUpgradeContent].forEach(c => c.style.display = 'none');
        this.classList.add('active');
        geoFenceContent.style.display = 'block';
        prepareGeoFencePanel();
    });

    workingModeBtn.addEventListener('click', function() {
        [geoFenceBtn, locationDataBtn, workingModeBtn, heartbeatBtn, otaUpgradeBtn].forEach(b => b.classList.remove('active'));
        [geoFenceContent, locationDataContent, workingModeContent, heartbeatContent, otaUpgradeContent].forEach(c => c.style.display = 'none');
        this.classList.add('active');
        workingModeContent.style.display = 'block';
        prepareWorkingModePanel();
    });

    heartbeatBtn.addEventListener('click', function() {
        [geoFenceBtn, locationDataBtn, workingModeBtn, heartbeatBtn, otaUpgradeBtn].forEach(b => b.classList.remove('active'));
        [geoFenceContent, locationDataContent, workingModeContent, heartbeatContent, otaUpgradeContent].forEach(c => c.style.display = 'none');
        this.classList.add('active');
        heartbeatContent.style.display = 'block';
        prepareHeartbeatPanel();
    });

    otaUpgradeBtn.addEventListener('click', function() {
        [geoFenceBtn, locationDataBtn, workingModeBtn, heartbeatBtn, otaUpgradeBtn].forEach(b => b.classList.remove('active'));
        [geoFenceContent, locationDataContent, workingModeContent, heartbeatContent, otaUpgradeContent].forEach(c => c.style.display = 'none');
        this.classList.add('active');
        otaUpgradeContent.style.display = 'block';
        prepareOtaUpgradePanel();
    });

    // Handle logo image error (if logo.png doesn't exist)
    const logo = document.getElementById('logo');
    logo.addEventListener('error', function() {
        // Create a placeholder logo with text
        this.style.display = 'none';
        const logoSection = document.querySelector('.logo-section');
        const placeholder = document.createElement('div');
        placeholder.innerHTML = '<h1 style="color: #4a90e2; font-size: 48px; margin: 0;">G-nee</h1>';
        placeholder.style.textAlign = 'center';
        logoSection.appendChild(placeholder);
    });
});
// Handle Navigation Switching
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const section = btn.dataset.section;
    document.querySelectorAll(".content-section").forEach((sec) => sec.classList.remove("active"));
    document.getElementById(section).classList.add("active");
  });
});

// ---------- GEO-FENCE SECTION ----------

// Toggle forms
const setBtn = document.getElementById("set-geofence-btn");
const getBtn = document.getElementById("get-geofence-btn");
const setForm = document.getElementById("set-geofence-form");
const getForm = document.getElementById("get-geofence-form");

setBtn.addEventListener("click", () => {
  setForm.classList.remove("hidden");
  getForm.classList.add("hidden");
});

getBtn.addEventListener("click", () => {
  getForm.classList.remove("hidden");
  setForm.classList.add("hidden");
});

// ---------- SET GEO-FENCE ----------
document.getElementById("submit-set-geofence").addEventListener("click", async () => {
  const deviceId = document.getElementById("set-device-id").value.trim();
  const lat = parseFloat(document.getElementById("lat").value);
  const lon = parseFloat(document.getElementById("lon").value);
  const radius = parseInt(document.getElementById("radius").value);
  const detectIntervalSec = parseInt(document.getElementById("detectIntervalSec").value);
  const index = parseInt(document.getElementById("index").value);

  const output = document.getElementById("set-geofence-output");
  output.innerText = "Setting Geo-Fence...";

  try {
    const response = await fetch(
      `http://ec2-98-92-120-126.compute-1.amazonaws.com:8080/api/geofences/${deviceId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ radius, detectIntervalSec, index, lat, lon }),
      }
    );

    const data = await response.json();

    if (data.status === "success") output.innerText = "✅ Geo-fence set OK";
    else if (data.status === "offline") output.innerText = "⚠️ Device offline";
    else if (data.status === "no_ack") output.innerText = "⚠️ No ACK from device";
    else output.innerText = JSON.stringify(data, null, 2);
  } catch (err) {
    output.innerText = `❌ Error: ${err.message}`;
  }
});

// ---------- GET GEO-FENCE ----------
document.getElementById("submit-get-geofence").addEventListener("click", async () => {
  const deviceId = document.getElementById("get-device-id").value.trim();
  const output = document.getElementById("get-geofence-output");
  output.innerText = "Fetching Geo-Fence...";

  try {
    const response = await fetch(
      `http://ec2-98-92-120-126.compute-1.amazonaws.com:8080/api/geofences/${deviceId}/read`
    );
    const data = await response.json();

    if (response.ok) {
      output.innerHTML = `
        <p><b>Device ID:</b> ${data.deviceId}</p>
        <p><b>Latitude:</b> ${data.lat}</p>
        <p><b>Longitude:</b> ${data.lon}</p>
        <p><b>Radius:</b> ${data.radius}</p>
        <p><b>Detect Interval:</b> ${data.detectIntervalSec}</p>
        <p><b>Detect Enabled:</b> ${data.detectEnabled}</p>
      `;
    } else {
      output.innerText = "⚠️ Failed to get Geo-Fence.";
    }
  } catch (err) {
    output.innerText = `❌ Error: ${err.message}`;
  }
});

