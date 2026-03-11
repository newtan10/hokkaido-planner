const { createApp, ref, computed, reactive, onMounted, watch } = Vue;

createApp({
    setup() {
        const currentTab = ref('itinerary');
        const selectedDate = ref('2026-03-14');
        const calcJpy = ref(null);
        const exchangeRate = ref(0.215); 

        // --- Data storage Key ---
        const STORAGE_KEYS = {
            ITINERARY: 'hokkaido_trip_itinerary_v1',
            SHOPPING: 'hokkaido_trip_shopping_v1',
            EXPENSES: 'hokkaido_trip_expenses_v1'
        };

        const weatherInfo = reactive({
            temp: '-', feel: '-', icon: 'fa-solid fa-spinner fa-spin text-ice-300', text: '載入中', location: '定位中...'
        });

        // --- API Function ---
        const getWeather = async (lat = 43.0618, lon = 141.3545, locationName = '北海道') => {
            try {
                weatherInfo.location = locationName;
                // timezone=auto 讓 API 自動判斷該座標的時區
                const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code&timezone=auto`);
                const data = await response.json();
                weatherInfo.temp = Math.round(data.current.temperature_2m);
                weatherInfo.feel = Math.round(data.current.apparent_temperature);
                const code = data.current.weather_code;
                if (code === 0) weatherInfo.icon = 'fa-solid fa-sun text-yellow-400';
                else if (code <= 3) weatherInfo.icon = 'fa-solid fa-cloud-sun text-slate-400';
                else if (code <= 67) weatherInfo.icon = 'fa-solid fa-cloud-rain text-ice-500';
                else if (code <= 77) weatherInfo.icon = 'fa-regular fa-snowflake text-ice-300';
                else weatherInfo.icon = 'fa-solid fa-cloud text-slate-400';
            } catch (error) { console.error("天氣失敗", error); }
        };

        const getExchangeRate = async () => {
            try {
                const response = await fetch('https://api.exchangerate-api.com/v4/latest/JPY');
                
                const data = await response.json();
                if (data?.rates?.TWD) exchangeRate.value = data.rates.TWD;
            } catch (error) { console.error("匯率失敗", error); }
        };

        // Use reactive to define dates for adding and deleting.
        const dates = reactive([
            { full: '2026-03-14', day: '週六', date: '14' },
            { full: '2026-03-15', day: '週日', date: '15' },
            { full: '2026-03-16', day: '週一', date: '16' },
            { full: '2026-03-17', day: '週二', date: '17' },
            { full: '2026-03-18', day: '週三', date: '18' },
            { full: '2026-03-19', day: '週四', date: '19' },
            { full: '2026-03-20', day: '週五', date: '20' },
            { full: '2026-03-21', day: '週六', date: '21' },
            { full: '2026-03-22', day: '週日', date: '22' }
        ]);

        //  Helper: Format date object
        const getFormattedDate = (dateObj) => {
            const yyyy = dateObj.getFullYear();
            const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
            const dd = String(dateObj.getDate()).padStart(2, '0');
            const fullDate = `${yyyy}-${mm}-${dd}`;
            const days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
            const dayStr = days[dateObj.getDay()];
            return { full: fullDate, day: dayStr, date: dd };
        };

        //  Function: Add one day
        const addNextDate = () => {
            const lastDateObj = dates[dates.length - 1];
            const nextDate = new Date(lastDateObj.full);
            nextDate.setDate(nextDate.getDate() + 1);
            
            const newDate = getFormattedDate(nextDate);
            dates.push(newDate);

            // Initialize the run array for this date
            if (!itineraryData[newDate.full]) itineraryData[newDate.full] = [];
            
            // Automatically switch to the new date and scroll
            selectedDate.value = newDate.full;
            setTimeout(() => {
                const container = document.querySelector('.overflow-x-auto');
                if(container) container.scrollLeft = container.scrollWidth;
            }, 100);
        };

        // Function: Add one day forward
        const addPrevDate = () => {
            const firstDateObj = dates[0];
            const prevDate = new Date(firstDateObj.full);
            prevDate.setDate(prevDate.getDate() - 1);

            const newDate = getFormattedDate(prevDate);
            dates.unshift(newDate);

            // Initialize the run array for this date
            if (!itineraryData[newDate.full]) itineraryData[newDate.full] = [];
            
            // Automatically switch to the new date and scroll
            selectedDate.value = newDate.full;
            setTimeout(() => {
                const container = document.querySelector('.overflow-x-auto');
                if(container) container.scrollLeft = 0;
            }, 100);
        };

        // --- Default data ---
        const defaultItinerary = {
            '2026-03-14': [
                { 
                    id: 1, name: '桃園國際機場集合', time: '07:00', category: '其他', note: '準備出發', transportMode: 'walk'
                },
                { 
                    id: 2, 
                    name: '星宇航空 (TPE -> HKD)', 
                    time: '09:00', 
                    category: '航班', 
                    flight: { from: 'TPE', to: 'HKD', dep: '09:00', arr: '13:30', no: 'JX860' },
                    transportMode: 'train', transportTime: '4.5小時' 
                },
                { id: 3, name: '前往函館RESOL飯店', time: '14:30', category: '住宿', note: '搭乘巴士前往飯店 Check-in', transportMode: 'car', transportTime: '30分' },
                { id: 4, name: '前往五稜郭', time: '15:00', category: '交通', note: '搭乘路面電車', transportMode: 'train', transportTime: '40分' },
                { id: 5, name: '五稜郭公園', time: '15:40', category: '景點', note: '六花亭 五稜郭店 / Alpen', transportMode: 'walk' }
            ],
            '2026-03-15': [
                { id: 1, name: '函館朝市廣場', time: '08:00', category: '美食', note: '步行前往', transportMode: 'walk', transportTime: '15分' },
                { id: 2, name: '金森紅磚倉庫', time: '10:00', category: '景點', note: '搭乘路面電車', transportMode: 'train', transportTime: '20分' },
                { id: 3, name: '幸運小丑漢堡 海灣地區本店', time: '12:00', category: '美食', transportMode: 'walk', transportTime: '5分' }
            ],
            '2026-03-16': [
                { id: 1, name: 'NIPPON租車公司 取車', time: '08:30', category: '交通', note: '函館站前店', transportMode: 'walk' },
                { id: 2, name: '開車出發', time: '08:45', category: '交通', transportMode: 'car', transportTime: '1.5小時' },
                { id: 3, name: 'Funkawan Bay Panorama Park', time: '10:10', category: '景點', note: '休息站 / 休息', transportMode: 'car' },
                { id: 4, name: '炭火ダイニングアペコロ', time: '12:10', category: '美食', note: '午餐', transportMode: 'car' },
                { id: 5, name: '留壽都滑雪場', time: '13:30', category: '景點', note: '下午滑雪行程', transportMode: 'car', transportTime: '50分' }
            ],
            '2026-03-17': [
                { id: 1, name: '留壽都滑雪', time: '09:00', category: '景點', note: '全天滑雪 / 早餐自理', transportMode: 'walk' },
                { id: 2, name: 'Rusutsu Resort Hotel', time: '18:00', category: '住宿', note: '入住 & 晚餐待定' }
            ],
            '2026-03-18': [
                { id: 1, name: '退房出發', time: '11:00', category: '交通', transportMode: 'car', transportTime: '2小時' },
                { id: 2, name: '民宿 青塚食堂', time: '13:00', category: '美食', note: '午餐' },
                { id: 3, name: 'Check-in Granbell Hotel Otaru', time: '15:00', category: '住宿', transportMode: 'car', transportTime: '20分' },
                { id: 4, name: '若鶏時代 なると 本店', time: '16:30', category: '美食' },
                { id: 5, name: '小樽天狗山', time: '18:00', category: '景點', note: '觀景臺 / 纜車' }
            ],
            '2026-03-19': [
                { id: 1, name: '小樽運河漫步', time: '09:00', category: '景點', note: '早餐自理' },
                { id: 2, name: '渡海家拉麵 (Ramen Tokaiya)', time: '11:45', category: '美食', note: '午餐' },
                { id: 3, name: '前往札幌 / 入住中島公園公寓', time: '15:00', category: '住宿', transportMode: 'car', transportTime: '50分' },
                { id: 4, name: '札幌諏訪神社', time: '16:00', category: '景點' },
                { id: 5, name: '北海道大學', time: '17:00', category: '景點' },
                { id: 6, name: '海鮮バイキング (Seafood Buffet)', time: '18:00', category: '美食', note: '晚餐吃到飽' }
            ],
            '2026-03-20': [
                { id: 1, name: '出發前往旭川', time: '07:30', category: '交通', transportMode: 'car', transportTime: '2.5小時' },
                { id: 2, name: '旭山動物園', time: '10:30', category: '景點', transportMode: 'walk' },
                { id: 3, name: '美瑛聖誕樹', time: '14:00', category: '景點', note: 'Christmas tree', transportMode: 'car' },
                { id: 4, name: '白金青池 & 白鬚瀑布', time: '15:00', category: '景點', transportMode: 'car' },
                { id: 5, name: '森林精靈露台', time: '17:00', category: '景點', note: '傍晚點燈' }
            ],
            '2026-03-21': [
                { id: 1, name: '札幌市區購物', time: '10:00', category: '購物', note: 'Shopping Day' },
                { id: 2, name: '根室花丸壽司', time: '12:30', category: '美食', note: '午餐' },
                { id: 3, name: '牛しゃぶ 牛すき 禅', time: '18:00', category: '美食', note: '壽喜燒吃到飽' }
            ],
            '2026-03-22': [
                { id: 1, name: '新千歲機場集合', time: '10:00', category: '交通', transportMode: 'car', transportTime: '1小時' },
                { 
                    id: 2,
                    name: '台灣虎航 (CTS -> TPE)', 
                    time: '11:55', 
                    category: '航班', 
                    flight: { from: 'CTS', to: 'TPE', dep: '11:55', arr: '15:35', no: 'IT235' }
                },
                { id: 3, name: '抵達桃園機場', time: '15:35', category: '其他', note: '溫暖的家' }
            ]
        };

        const itineraryData = reactive({ ...defaultItinerary });
        const shoppingList = reactive([]);
        const expenses = reactive([]);

        // --- Read and store logic ---
        const loadSavedData = () => {
            const savedItinerary = localStorage.getItem(STORAGE_KEYS.ITINERARY);
            if (savedItinerary) {
                try {
                    const parsed = JSON.parse(savedItinerary);
                    for (const key in itineraryData) delete itineraryData[key];
                    Object.assign(itineraryData, parsed);
                } catch(e) {}
            }
            const savedShopping = localStorage.getItem(STORAGE_KEYS.SHOPPING);
            if (savedShopping) {
                try {
                    const parsed = JSON.parse(savedShopping);
                    shoppingList.splice(0, shoppingList.length, ...parsed);
                } catch(e) {}
            }
            const savedExpenses = localStorage.getItem(STORAGE_KEYS.EXPENSES);
            if (savedExpenses) {
                try {
                    const parsed = JSON.parse(savedExpenses);
                    expenses.splice(0, expenses.length, ...parsed);
                } catch(e) {}
            }
        };

        watch(itineraryData, (newVal) => localStorage.setItem(STORAGE_KEYS.ITINERARY, JSON.stringify(newVal)), { deep: true });
        watch(shoppingList, (newVal) => localStorage.setItem(STORAGE_KEYS.SHOPPING, JSON.stringify(newVal)), { deep: true });
        watch(expenses, (newVal) => localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(newVal)), { deep: true });

        onMounted(() => { 
            loadSavedData(); 
            
            // 嘗試取得定位
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (pos) => getWeather(pos.coords.latitude, pos.coords.longitude, '目前位置'),
                    () => getWeather() // 失敗或拒絕則使用預設值(北海道)
                );
            } else {
                getWeather();
            }
            
            getExchangeRate(); 
        });

        const showModal = ref(false), isEditing = ref(false), form = reactive({ id: null, name: '', time: '', category: '景點', note: '', transportMode: 'walk' });
        const showShopModal = ref(false), isEditingShop = ref(false), shopForm = reactive({ name: '', store: '', image: null });
        let editingShopItemRef = null;

        const showExpenseModal = ref(false);
        const expenseForm = reactive({ id: null, date: '2026-03-14', name: '', amount: '', category: '飲食', payment: '現金', currency: 'JPY' });

        watch(() => expenseForm.currency, (newVal) => {
            if (newVal === 'TWD' && expenseForm.payment === '星展信用卡') {
                expenseForm.payment = '信用卡';
            }
        });

        const currentItinerary = computed(() => itineraryData[selectedDate.value] || []);
        
        // Shopping Logic
        const groupedShoppingList = computed(() => {
            const groups = {};
            shoppingList.forEach(item => {
                const store = item.store || '未分類';
                if (!groups[store]) groups[store] = [];
                groups[store].push(item);
            });
            return groups;
        });

        // Expense & Rewards Logic
        const expensesStats = computed(() => {
            let totalJPY = 0;
            let totalTWD = 0;
            expenses.forEach(item => {
                const val = parseInt(item.amount || 0);
                if (item.currency === 'TWD') {
                    totalTWD += val;
                    totalJPY += (val / exchangeRate.value); 
                } else {
                    totalJPY += val;
                    totalTWD += (val * exchangeRate.value); 
                }
            });
            return { jpy: Math.round(totalJPY), twd: Math.round(totalTWD) };
        });

        const dbsStats = computed(() => {
            const dbsExpenses = expenses.filter(e => e.payment === '星展信用卡');
            const totalSpent = dbsExpenses.reduce((sum, item) => {
                let amountTWD = 0;
                if (item.currency === 'TWD') amountTWD = parseInt(item.amount || 0);
                else amountTWD = parseInt(item.amount || 0) * exchangeRate.value * 1.015;
                return sum + amountTWD;
            }, 0);
            const spentTWD = Math.round(totalSpent);
            const baseReward = Math.round(spentTWD * 0.01);
            const bonusCap = 600;
            const bonusRate = 0.04;
            const bonusLimitTWD = 15000;
            const bonusReward = Math.min(Math.round(spentTWD * bonusRate), bonusCap);
            const totalReward = baseReward + bonusReward;
            const percent = Math.min(Math.round((spentTWD / bonusLimitTWD) * 100), 100);
            return { spent: spentTWD, reward: totalReward, percent: percent };
        });

        // Helpers
        const formatDate = (d) => d; 
        const getCategoryIcon = (c) => {
            const map = { '景點': 'fa-camera', '住宿': 'fa-bed', '美食': 'fa-utensils', '購物': 'fa-bag-shopping', '交通': 'fa-train', '其他': 'fa-star', '航班': 'fa-plane' };
            return `fa-solid ${map[c] || 'fa-circle'}`;
        };
        const getTransportIcon = (m) => {
            const map = { 'walk': 'fa-person-walking', 'car': 'fa-car', 'train': 'fa-train-subway' };
            return `fa-solid ${map[m] || 'fa-person-walking'}`;
        };
        
        const openMap = (k) => k && window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(k)}`, '_blank');
        
        // CRUD Functions
        const openAddModal = () => { isEditing.value = false; Object.assign(form, { id: Date.now(), name: '', time: '', category: '景點', note: '', transportMode: 'walk' }); showModal.value = true; };
        const editItem = (item) => { isEditing.value = true; Object.assign(form, item); showModal.value = true; };

        const saveItem = () => { 
            if (!itineraryData[selectedDate.value]) itineraryData[selectedDate.value] = [];
            
            const list = itineraryData[selectedDate.value];

            if (isEditing.value) { 
                const idx = list.findIndex(i => i.id === form.id); 
                if (idx !== -1) list[idx] = { ...form }; 
            } else { 
                list.push({ ...form }); 
            } 

            list.sort((a, b) => {
                return a.time.localeCompare(b.time);
            });

            showModal.value = false; 
        };

        const deleteItem = () => { if(confirm('刪除？')) { const idx = itineraryData[selectedDate.value].findIndex(i => i.id === form.id); if (idx !== -1) itineraryData[selectedDate.value].splice(idx, 1); showModal.value = false; } };
        const closeModal = () => showModal.value = false;
        let dragStartIndex = null;
        const dragStart = (i) => dragStartIndex = i;
        const drop = (i) => { const list = itineraryData[selectedDate.value]; const item = list.splice(dragStartIndex, 1)[0]; list.splice(i, 0, item); dragStartIndex = null; };

        const openShopModal = () => { 
            isEditingShop.value = false;
            editingShopItemRef = null;
            shopForm.name = ''; shopForm.store = ''; shopForm.image = null; 
            showShopModal.value = true; 
        };
        const editShopItem = (item) => {
            isEditingShop.value = true;
            editingShopItemRef = item; // 紀錄目前正在編輯原本的哪一個物件
            Object.assign(shopForm, item);
            showShopModal.value = true;
        };
        const compressImage = (file, maxWidth = 400, quality = 0.7) => {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = (event) => {
                    const img = new Image();
                    img.src = event.target.result;
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        let width = img.width, height = img.height;
                        if (width > maxWidth) { height = Math.round((height * maxWidth) / width); width = maxWidth; }
                        canvas.width = width; canvas.height = height;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, width, height);
                        resolve(canvas.toDataURL('image/jpeg', quality));
                    };
                    img.onerror = (error) => reject(error);
                };
                reader.onerror = (error) => reject(error);
            });
        };
        const handleImageUpload = async (e) => { 
            const file = e.target.files[0]; 
            if(file) {
                try { shopForm.image = await compressImage(file); } 
                catch (error) { console.error("Img error"); }
            }
        };
        const toggleShopCheck = (item) => {
            item.checked = !item.checked;
        };
        const saveShopItem = () => { 
            if(shopForm.name) { 
                const newItem = { ...shopForm, store: shopForm.store || '未分類' };
                if (isEditingShop.value && editingShopItemRef) {
                    const idx = shoppingList.indexOf(editingShopItemRef);
                    if (idx !== -1) shoppingList[idx] = newItem;
                } else {
                    shoppingList.push({ ...newItem, checked: false }); 
                }
                showShopModal.value = false; 
            } 
        };
        const removeShoppingItem = (item) => { 
            if(confirm('刪除？')) {
                const idx = shoppingList.indexOf(item);
                if (idx !== -1) shoppingList.splice(idx, 1);
            }
        };

        const openExpenseModal = (item = null) => { 
            if (item) Object.assign(expenseForm, item);
            else Object.assign(expenseForm, { id: null, date: '2026-03-14', name: '', amount: '', category: '飲食', payment: '現金', currency: 'JPY' });
            showExpenseModal.value = true; 
        };
        const saveExpense = () => { 
            if(expenseForm.amount) { 
                if (expenseForm.id) {
                    const idx = expenses.findIndex(e => e.id === expenseForm.id);
                    if (idx !== -1) expenses[idx] = { ...expenseForm };
                } else { expenses.unshift({ ...expenseForm, id: Date.now() }); }
                showExpenseModal.value = false; 
            } 
        };
        const deleteExpense = () => {
            if(confirm('確定要刪除此筆花費？')) {
                const idx = expenses.findIndex(e => e.id === expenseForm.id);
                if (idx !== -1) expenses.splice(idx, 1);
                showExpenseModal.value = false;
            }
        };

        const exportData = () => {
            const data = { itinerary: itineraryData, shopping: shoppingList, expenses: expenses };
            const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `大阪行程備份_${new Date().toISOString().slice(0,10)}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        };

        const importData = (event) => {
            const file = event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parsed = JSON.parse(e.target.result);
                    if (confirm('匯入將會覆蓋目前手機上的所有資料，確定嗎？')) {
                        if (parsed.itinerary) { for (const key in itineraryData) delete itineraryData[key]; Object.assign(itineraryData, parsed.itinerary); }
                        if (parsed.shopping) { shoppingList.splice(0, shoppingList.length, ...parsed.shopping); }
                        if (parsed.expenses) { expenses.splice(0, expenses.length, ...parsed.expenses); }
                        alert('匯入成功！資料已同步。');
                    }
                } catch (err) { console.error(err); alert('檔案格式錯誤，無法匯入。'); }
            };
            reader.readAsText(file);
            event.target.value = '';
        };

        const deleteDate = (targetFull) => {
            if (dates.length <= 1) {
                alert("至少需要保留一天行程！");
                return;
            }

            if (!confirm(`確定要刪除 ${targetFull} 及其所有行程嗎？`)) return;

            const idx = dates.findIndex(d => d.full === targetFull);
            if (idx === -1) return;

            dates.splice(idx, 1);

            // 3. (Choosen) Delete the travel data for this date to avoid accumulating junk data.
            // Note: If you do not delete itineraryData[targetFull], the trip will still be there when you add the same date back next time
            delete itineraryData[targetFull];

            // 4. Automatically select the nearest date
            // If the last day is deleted, select the new last day; otherwise, select the next day that appears in the original position.
            const newIdx = Math.min(idx, dates.length - 1);
            selectedDate.value = dates[newIdx].full;
        };

        return { 
            currentTab, dates, selectedDate, formatDate, itineraryData, currentItinerary, 
            shoppingList, groupedShoppingList, expenses, expensesStats, dbsStats,
            calcJpy, exchangeRate, weatherInfo, getCategoryIcon, getTransportIcon, openMap, 
            showModal, isEditing, form, openAddModal, editItem, saveItem, deleteItem, closeModal, dragStart, drop, toggleShopCheck,
            showShopModal, isEditingShop, shopForm, openShopModal, editShopItem, handleImageUpload, saveShopItem, removeShoppingItem, 
            showExpenseModal, expenseForm, openExpenseModal, saveExpense, deleteExpense,
            exportData, importData,
            addNextDate, addPrevDate, deleteDate
        };
    }
}).mount('#app');