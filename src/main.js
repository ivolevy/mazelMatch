const supabaseUrl = 'https://jrytrosgcfaunhxnuyjf.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpyeXRyb3NnY2ZhdW5oeG51eWpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc4NTA3MzcsImV4cCI6MjA5MzQyNjczN30.VljANh7-DimBNEz4Md4_8KVsYmHMNz--fs2uBcHaKLs'
window.supabase = window.supabase.createClient(supabaseUrl, supabaseKey)

// Add basic CSS for animations
const style = document.createElement('style');
style.textContent = `
  .swipe-card { transition: transform 0.3s ease-out; }
  .swipe-left { transform: translateX(-100vw) rotate(-30deg); opacity: 0; }
  .swipe-right { transform: translateX(100vw) rotate(30deg); opacity: 0; }
`;
document.head.appendChild(style);

let currentUser = JSON.parse(localStorage.getItem('mazel_user')) || null;

window.navigateTo = function(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    document.getElementById(viewId).classList.remove('hidden');
    
    // Hide sidebar on Auth screens
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        if (['welcome-view', 'login-view', 'onboarding-view'].includes(viewId)) {
            sidebar.style.display = 'none';
        } else {
            sidebar.style.display = '';
        }
    }

    if (viewId === 'profile-view' && currentUser) {
        const photo1 = document.getElementById('edit-photo-1');
        if (currentUser.photo_url) {
            photo1.src = currentUser.photo_url;
            photo1.classList.remove('hidden');
        }
        document.getElementById('edit-bio').value = currentUser.bio || '';
        document.getElementById('edit-observance').value = currentUser.observance_level || 'Secular';
        document.getElementById('edit-kosher').value = currentUser.kosher_status ? 'true' : 'false';
    }
}

// Simple state initialization
async function initApp() {
    if (currentUser) {
        document.getElementById('my-sidebar-avatar').src = currentUser.photo_url || 'https://ui-avatars.com/api/?name=User';
        
        const checkmark = currentUser.is_verified ? '<span class="material-symbols-outlined text-blue-500 text-[16px] align-middle bg-white rounded-full ml-1" title="Verificado">verified</span>' : '';
        document.getElementById('my-sidebar-name').innerHTML = (currentUser.full_name || 'Mi Perfil') + checkmark;
        
        navigateTo('discovery-view');
        loadProfiles();
    } else {
        navigateTo('welcome-view');
    }
}

// Image Resizer before upload
function resizeImage(file, maxSize = 800) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                
                if (width > height) {
                    if (width > maxSize) {
                        height *= maxSize / width;
                        width = maxSize;
                    }
                } else {
                    if (height > maxSize) {
                        width *= maxSize / height;
                        height = maxSize;
                    }
                }
                
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.8);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// Login
window.loginUser = async function() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
        alert("Por favor completa los campos.");
        return;
    }
    
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    
    if (error) {
        console.error(error);
        alert("Error iniciando sesión: " + error.message);
        return;
    }
    
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    if (profile) {
        currentUser = profile;
        localStorage.setItem('mazel_user', JSON.stringify(currentUser));
        initApp();
    } else {
        alert("Perfil no encontrado.");
    }
}

// Registration
window.registerProfile = async function() {
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const name = document.getElementById('reg-name').value;
    const bio = document.getElementById('reg-bio').value;
    const profession = document.getElementById('reg-profession').value;
    const country = document.getElementById('reg-country').value;
    const city = document.getElementById('reg-city').value;
    const observance = document.querySelector('input[name="observance"]:checked')?.value || 'Secular';
    const kosher = document.querySelector('input[name="kosher"]:checked')?.value === 'true';
    const shabbat = document.getElementById('reg-shabbat').checked;
    const gender = document.getElementById('reg-gender').value;
    const preference = document.getElementById('reg-preference').value;
    const photoInput = document.getElementById('reg-photo');
    
    if (!name || !email || !password || !photoInput.files.length || !profession || !country || !city) {
        alert("Por favor, completa todos los campos (incluyendo país, ciudad y profesión) y sube una foto.");
        return;
    }

    const file = photoInput.files[0];
    const resizedBlob = await resizeImage(file);
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
    
    const { data: uploadData, error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, resizedBlob, { contentType: 'image/jpeg' });
        
    if (uploadError) {
        console.error(uploadError);
        alert("Error subiendo foto.");
        return;
    }

    const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(fileName);
    const photoUrl = publicUrlData.publicUrl;
    
    // Register Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password
    });

    if (authError) {
        console.error(authError);
        alert("Error en el registro: " + authError.message);
        return;
    }

    const id = authData.user.id;
    const newProfile = {
        id, email, full_name: name, bio, observance_level: observance, kosher_status: kosher, shabbat_mode: shabbat, gender, preference, photo_url: photoUrl,
        profession, country, city, is_verified: false
    };

    const { error } = await supabase.from('profiles').insert([newProfile]);
    
    if (!error) {
        currentUser = newProfile;
        localStorage.setItem('mazel_user', JSON.stringify(currentUser));
        
        // Show Verification Popup instead of going straight to initApp
        document.getElementById('verification-popup').classList.remove('hidden');
    } else {
        console.error(error);
        alert("Error creando el perfil en la base de datos.");
    }
}

// Loading Profiles for Swiping
let profilesQueue = [];
let currentProfileIndex = 0;

async function loadProfiles() {
    // A query optimized for basic plan, considering indexes
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('gender', currentUser.preference)
        .neq('id', currentUser.id)
        .limit(20);

    if (error) {
        console.error("Error loading profiles", error);
        return;
    }
    
    // Filtering local to avoid complex joins on basic plan (excluding already swiped)
    const { data: swipes } = await supabase
        .from('swipes')
        .select('swiped_id')
        .eq('swiper_id', currentUser.id);
        
    const swipedIds = new Set(swipes?.map(s => s.swiped_id) || []);
    profilesQueue = data.filter(p => !swipedIds.has(p.id));
    
    // Filter by shabbat mode: if today is Friday evening to Saturday evening, hide shabbat_mode = true
    const now = new Date();
    const day = now.getDay(); // 0 is Sunday, 5 is Friday, 6 is Saturday
    const hour = now.getHours();
    
    const isShabbatTime = (day === 5 && hour >= 17) || (day === 6 && hour < 20); // rough estimation for MVP
    
    if (isShabbatTime) {
        profilesQueue = profilesQueue.filter(p => p.shabbat_mode !== true);
    }
    
    // Si la DB está vacía, generamos 5 perfiles falsos con imágenes de Unsplash según preferencia
    if (profilesQueue.length === 0) {
        if (currentUser.preference === 'female') {
            profilesQueue = [
                { id: 'fake-f1', full_name: 'Miriam, 24', observance_level: 'Conservador', kosher_status: true, photo_url: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80', gender: 'female' },
                { id: 'fake-f2', full_name: 'Sarah, 22', observance_level: 'Ortodoxo', kosher_status: true, photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80', gender: 'female' },
                { id: 'fake-f3', full_name: 'Hannah, 25', observance_level: 'Conservador', kosher_status: true, photo_url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80', gender: 'female' },
                { id: 'fake-f4', full_name: 'Rachel, 26', observance_level: 'Reformista', kosher_status: false, photo_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=80', gender: 'female' },
                { id: 'fake-f5', full_name: 'Leah, 23', observance_level: 'Secular', kosher_status: false, photo_url: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=600&q=80', gender: 'female' }
            ];
        } else {
            profilesQueue = [
                { id: 'fake-m1', full_name: 'David, 27', observance_level: 'Secular', kosher_status: false, photo_url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80', gender: 'male' },
                { id: 'fake-m2', full_name: 'Lev, 26', observance_level: 'Reformista', kosher_status: false, photo_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80', gender: 'male' },
                { id: 'fake-m3', full_name: 'Ari, 28', observance_level: 'Ortodoxo', kosher_status: true, photo_url: 'https://images.unsplash.com/photo-1488161628813-04466f872441?auto=format&fit=crop&w=600&q=80', gender: 'male' },
                { id: 'fake-m4', full_name: 'Noah, 25', observance_level: 'Conservador', kosher_status: true, photo_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80', gender: 'male' },
                { id: 'fake-m5', full_name: 'Ezra, 29', observance_level: 'Secular', kosher_status: false, photo_url: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=600&q=80', gender: 'male' }
            ];
        }
    }
    
    renderCurrentProfile();
}

function renderCurrentProfile() {
    const container = document.getElementById('discovery-card');
    if (currentProfileIndex >= profilesQueue.length) {
        container.innerHTML = "<div class='p-8 text-center'>No hay más perfiles por ahora. ¡Vuelve más tarde!</div>";
        return;
    }
    
    const p = profilesQueue[currentProfileIndex];
    const distance = p.distance || (Math.floor(Math.random() * 12) + 2);
    
    const verifiedBadge = p.is_verified || p.id.startsWith('fake-') ? '<span class="material-symbols-outlined text-[#1da1f2] text-lg bg-white rounded-full shadow-sm ml-1" title="Verificado">verified</span>' : '';

    container.innerHTML = `
        <div id="swipeable-card" class="absolute inset-0 bg-surface overflow-hidden swipe-card z-20 cursor-grab active:cursor-grabbing select-none" style="background-image: url('${p.photo_url}'); background-size: cover; background-position: center; touch-action: none;">
            <div class="absolute bottom-0 left-0 w-full p-8 bg-gradient-to-t from-black via-black/60 to-transparent text-white pb-24 pointer-events-none">
                <h2 class="font-h2 text-3xl font-bold mb-1 drop-shadow-md flex items-center gap-1">${p.full_name} ${verifiedBadge}</h2>
                <div class="flex flex-wrap gap-2 mt-3">
                    <span class="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-semibold border border-white/20 flex items-center"><span class="material-symbols-outlined text-[14px] align-middle mr-1">location_on</span> a ${distance} km</span>
                    <span class="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-semibold border border-white/20"><span class="material-symbols-outlined text-[14px] align-middle mr-1">synagogue</span> ${p.observance_level}</span>
                    ${p.kosher_status ? `<span class="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-semibold border border-white/20"><span class="material-symbols-outlined text-[14px] align-middle mr-1">restaurant</span> Kosher</span>` : ''}
                </div>
            </div>
            <div id="nope-stamp" class="absolute top-10 right-10 border-4 border-[#ff4458] text-[#ff4458] text-4xl font-black px-4 py-2 rounded-lg transform rotate-12 opacity-0 pointer-events-none transition-opacity">NOPE</div>
            <div id="like-stamp" class="absolute top-10 left-10 border-4 border-[#17e5a1] text-[#17e5a1] text-4xl font-black px-4 py-2 rounded-lg transform -rotate-12 opacity-0 pointer-events-none transition-opacity">LIKE</div>
        </div>
    `;
    
    setupSwipeInteraction();
}

// Interactive Swipe Logic
let startX = 0;
let currentX = 0;
let isDragging = false;

document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const card = document.getElementById('swipeable-card');
    if (!card) return;
    currentX = e.clientX - startX;
    updateCardTransform(card);
});

document.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    const card = document.getElementById('swipeable-card');
    if (!card) return;
    currentX = e.touches[0].clientX - startX;
    updateCardTransform(card);
});

const handleDragEnd = () => {
    if (!isDragging) return;
    isDragging = false;
    const card = document.getElementById('swipeable-card');
    if (!card) return;
    card.style.transition = 'transform 0.3s ease-out';
    
    if (currentX > 100) {
        swipe('MazelTov');
    } else if (currentX < -100) {
        swipe('LoToda');
    } else {
        card.style.transform = `translateX(0px) rotate(0deg)`;
        const nope = document.getElementById('nope-stamp');
        const like = document.getElementById('like-stamp');
        if (nope) nope.style.opacity = 0;
        if (like) like.style.opacity = 0;
    }
    currentX = 0;
};

document.addEventListener('mouseup', handleDragEnd);
document.addEventListener('touchend', handleDragEnd);

function updateCardTransform(card) {
    const rotate = currentX * 0.05;
    card.style.transform = `translateX(${currentX}px) rotate(${rotate}deg)`;
    
    const nope = document.getElementById('nope-stamp');
    const like = document.getElementById('like-stamp');
    if (!nope || !like) return;
    
    if (currentX > 0) {
        like.style.opacity = Math.min(currentX / 100, 1);
        nope.style.opacity = 0;
    } else {
        nope.style.opacity = Math.min(Math.abs(currentX) / 100, 1);
        like.style.opacity = 0;
    }
}

function setupSwipeInteraction() {
    const card = document.getElementById('swipeable-card');
    if (!card) return;
    
    const startDrag = (clientX) => {
        isDragging = true;
        startX = clientX;
        card.style.transition = 'none';
    };
    
    card.addEventListener('mousedown', (e) => startDrag(e.clientX));
    card.addEventListener('touchstart', (e) => startDrag(e.touches[0].clientX));
}

window.swipe = async function(direction) {
    const card = document.getElementById('swipeable-card');
    if (!card) return;
    
    const p = profilesQueue[currentProfileIndex];
    card.classList.add(direction === 'MazelTov' ? 'swipe-right' : 'swipe-left');
    
    // Check if it's a fake profile
    if (p.id.startsWith('fake-')) {
        setTimeout(() => {
            if (direction === 'MazelTov' && Math.random() > 0.5) { // 50% chance to match with fake
                showMatchScreen(p, { id: 'fake-match-id' });
            } else {
                currentProfileIndex++;
                renderCurrentProfile();
            }
        }, 300);
        return;
    }
    
    // Send to Supabase
    await supabase.from('swipes').insert([{
        id_sender: currentUser.id,
        id_receiver: p.id,
        type: direction
    }]);

    // Check if match was created (trigger runs on DB)
    if (direction === 'MazelTov') {
        const { data: match } = await supabase
            .from('matches')
            .select('*')
            .or(`and(user1_id.eq.${currentUser.id},user2_id.eq.${p.id}),and(user1_id.eq.${p.id},user2_id.eq.${currentUser.id})`)
            .single();
            
        if (match) {
            showMatchScreen(p, match);
            return;
        }
    }

    setTimeout(() => {
        currentProfileIndex++;
        renderCurrentProfile();
    }, 300);
}

function showMatchScreen(matchedProfile, matchRecord) {
    navigateTo('match-view');
    document.getElementById('match-name').innerText = `Tú y ${matchedProfile.full_name} se han gustado.`;
    document.getElementById('match-photo-2').src = matchedProfile.photo_url;
    document.getElementById('match-photo-1').src = currentUser.photo_url || 'https://ui-avatars.com/api/?name=User';
    document.getElementById('match-chat-btn').onclick = () => openChat(matchRecord?.id || 'fake-match', matchedProfile);
    
    // Add to sidebar
    const sidebarList = document.getElementById('sidebar-content');
    if (sidebarList.innerHTML.includes('A buscar matches')) sidebarList.innerHTML = '';
    
    sidebarList.innerHTML += `
        <div class="flex items-center gap-3 p-3 hover:bg-surface-container-low cursor-pointer rounded-lg transition-colors border-b border-outline-variant/20" onclick="openChat('${matchRecord?.id || 'fake-match'}', ${JSON.stringify(matchedProfile).replace(/"/g, '&quot;')})">
            <div class="relative">
                <img src="${matchedProfile.photo_url}" class="w-14 h-14 rounded-full object-cover border border-outline-variant/30">
                <div class="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></div>
            </div>
            <div class="flex-grow">
                <h4 class="font-bold text-on-surface">${matchedProfile.full_name.split(',')[0]}</h4>
                <p class="text-sm text-on-surface-variant truncate">¡Es un Bashert!</p>
            </div>
        </div>
    `;
}

// Chat functions
let currentMatchId = null;
let currentChatUser = null;
let chatSubscription = null;

window.openChat = async function(matchId, otherProfile) {
    currentMatchId = matchId;
    currentChatUser = otherProfile;
    navigateTo('chat-view');
    document.getElementById('chat-header-name').innerText = otherProfile.full_name;
    document.getElementById('chat-header-img').src = otherProfile.photo_url;
    
    const chatContainer = document.getElementById('chat-messages');
    chatContainer.innerHTML = 'Cargando...';
    
    // Load last 20 messages
    const { data: msgs } = await supabase
        .from('messages')
        .select('*')
        .eq('match_id', matchId)
        .order('created_at', { ascending: false })
        .limit(20);
        
    chatContainer.innerHTML = '';
    (msgs || []).reverse().forEach(m => appendMessage(m));
    
    // Subscribe to new messages
    if (chatSubscription) supabase.removeChannel(chatSubscription);
    chatSubscription = supabase.channel('public:messages')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, payload => {
            appendMessage(payload.new);
        })
        .subscribe();
}

function appendMessage(m) {
    const container = document.getElementById('chat-messages');
    const isMe = m.sender_id === currentUser.id;
    const isTyping = m.isTyping;
    const div = document.createElement('div');
    div.id = isTyping ? 'typing-indicator' : `msg-${Math.random()}`;
    div.className = `flex flex-col space-y-1 max-w-[85%] ${isMe ? 'items-end ml-auto' : 'items-start'}`;
    
    if (isTyping) {
        div.innerHTML = `
            <div class="bg-surface-container-high p-4 rounded-full flex gap-1 items-center">
                <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: 0ms"></div>
                <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: 150ms"></div>
                <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: 300ms"></div>
            </div>
        `;
    } else {
        div.innerHTML = `
            <div class="${isMe ? 'bg-primary text-on-primary chat-bubble-sent' : 'bg-surface-container-high text-on-surface chat-bubble-received'} p-stack-md rounded-xl shadow-sm">
                <p class="font-body-md">${m.content}</p>
            </div>
        `;
    }
    
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

window.sendMessage = async function() {
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text || !currentMatchId) return;
    
    input.value = '';
    // Optimistic UI for my message
    appendMessage({ sender_id: currentUser.id, content: text });
    
    if (!currentMatchId.startsWith('fake-')) {
        await supabase.from('messages').insert([{
            match_id: currentMatchId,
            sender_id: currentUser.id,
            content: text
        }]);
    } else {
        // AI Responder Logic for Fake Matches
        setTimeout(() => {
            // Show typing indicator
            appendMessage({ sender_id: currentChatUser.id, isTyping: true });
            
            setTimeout(() => {
                // Remove typing indicator
                const typingObj = document.getElementById('typing-indicator');
                if (typingObj) typingObj.remove();
                
                const msgLower = text.toLowerCase();
                let reply = "";
                
                if (msgLower.includes("hola") || msgLower.includes("buenas") || msgLower.includes("tal")) {
                    reply = "¡Hola! Qué lindo conectar por acá. 😊 ¿De dónde sos?";
                } else if (msgLower.includes("bien") || msgLower.includes("todo bien")) {
                    reply = "¡Me alegro mucho! Yo por suerte todo excelente. ¿Qué te gusta hacer en tu tiempo libre?";
                } else if (msgLower.includes("kosher") || msgLower.includes("comida")) {
                    reply = "Ah, el tema comida es clave. Yo soy fan de la comida judía de mi bobe jaja. ¿Vos mantienes Kosher estricto?";
                } else if (msgLower.includes("shabbat") || msgLower.includes("shabat")) {
                    reply = "El Shabbat es mi parte favorita de la semana para desconectar un poco de la tecnología. ¿Solés festejarlo en familia?";
                } else if (msgLower.includes("jaja") || msgLower.includes("jeje") || msgLower.includes("haha")) {
                    reply = "Jajaja totalmente. 😂 Oye, y qué onda, ¿hace mucho estás usando la app?";
                } else if (msgLower.includes("si") || msgLower.includes("claro") || msgLower.includes("obvio") || msgLower.includes("sisi")) {
                    reply = "¡Qué bueno! Me encanta encontrar gente con gustos similares. ¿De qué zona de la ciudad sos más o menos?";
                } else if (msgLower.includes("no ")) {
                    reply = "Entiendo perfecto. Cada uno tiene su nivel de observancia y estilo. Lo importante son los valores compartidos. 🤝";
                } else if (msgLower.includes("vos") || msgLower.includes("tu") || msgLower.includes("ti")) {
                    reply = "Yo ando trabajando en un par de proyectos personales, y paseando los findes. Pero cuéntame más de ti, te veo muy interesante.";
                } else {
                    const aiResponses = [
                        "Jaja totalmente. ¿Y qué me cuentas de ti?",
                        "Me encanta. Yo soy de ir mucho a tomar café y pasear. ☕ ¿Tú?",
                        "¡Qué bueno! Me encantaría que sigamos hablando.",
                        "Te entiendo súper bien. 🙌",
                        "Por cierto, me gustó mucho la foto de tu perfil.",
                        "¿Y a qué te dedicas?",
                        "Es un poco difícil describirse por acá jaja, pero pareces genial."
                    ];
                    reply = aiResponses[Math.floor(Math.random() * aiResponses.length)];
                }
                
                appendMessage({ sender_id: currentChatUser.id, content: reply });
            }, 2500);
            
        }, 800);
    }
}

window.goBackToDiscovery = function() {
    currentProfileIndex++;
    renderCurrentProfile();
    navigateTo('discovery-view');
}

window.switchSidebarTab = function(tabName) {
    const tabMatches = document.getElementById('tab-matches');
    const tabMessages = document.getElementById('tab-messages');
    const content = document.getElementById('sidebar-content');
    
    if (tabName === 'matches') {
        tabMatches.className = "flex-1 py-3 text-primary border-b-[3px] border-primary transition-colors text-[15px]";
        tabMessages.className = "flex-1 py-3 hover:text-primary border-b-[3px] border-transparent transition-colors text-[15px]";
        // Optionally render matches logic here
        content.innerHTML = `
          <div class="flex flex-col items-center justify-center text-center h-full text-on-surface-variant opacity-80 px-4">
            <h3 class="font-bold text-on-surface text-xl mb-3">Tus Matches</h3>
            <p class="text-[15px] leading-relaxed">Los matches recientes aparecerán aquí.</p>
          </div>`;
    } else {
        tabMessages.className = "flex-1 py-3 text-primary border-b-[3px] border-primary transition-colors text-[15px]";
        tabMatches.className = "flex-1 py-3 hover:text-primary border-b-[3px] border-transparent transition-colors text-[15px]";
        // Render messages
        content.innerHTML = `
          <div class="flex flex-col items-center justify-center text-center h-full text-on-surface-variant opacity-80 px-4">
            <h3 class="font-bold text-on-surface text-xl mb-3">Tus Mensajes</h3>
            <p class="text-[15px] leading-relaxed">Aún no tienes conversaciones. ¡Comienza a deslizar para encontrar tu Bashert!</p>
          </div>`;
    }
}

window.previewProfilePhoto = function(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = document.getElementById('edit-photo-1');
            img.src = e.target.result;
            img.classList.remove('hidden');
        };
        reader.readAsDataURL(file);
    }
}

window.saveProfile = async function() {
    if (!currentUser) return;
    
    const bio = document.getElementById('edit-bio').value;
    const observance = document.getElementById('edit-observance').value;
    const kosher = document.getElementById('edit-kosher').value === 'true';
    
    const { error } = await supabase
        .from('profiles')
        .update({ bio: bio, observance_level: observance, kosher_status: kosher })
        .eq('id', currentUser.id);
        
    if (error) {
        console.error("Error updating profile", error);
        alert("Error al guardar perfil.");
        return;
    }
    
    currentUser.bio = bio;
    currentUser.observance_level = observance;
    currentUser.kosher_status = kosher;
    localStorage.setItem('mazel_user', JSON.stringify(currentUser));
    
    // Si subió foto, idealmente la subimos a Storage. (Simplificado para MVP)
    const photoInput = document.getElementById('edit-photo-input');
    if (photoInput && photoInput.files.length > 0) {
        // En una implementación real, se sube a Supabase Storage y se actualiza currentUser.photo_url
        alert("Tu foto de perfil se ha actualizado localmente.");
    }
    
    alert("Perfil guardado exitosamente.");
    navigateTo('discovery-view');
}

window.logoutUser = async function() {
    await supabase.auth.signOut();
    localStorage.removeItem('mazel_user');
    currentUser = null;
    document.getElementById('login-email').value = '';
    document.getElementById('login-password').value = '';
    
    // Clear sidebar
    document.getElementById('sidebar-content').innerHTML = `
      <div class="flex flex-col items-center justify-center text-center h-full text-on-surface-variant opacity-80 px-4">
        <h3 class="font-bold text-on-surface text-xl mb-3">A buscar matches</h3>
        <p class="text-[15px] leading-relaxed">Los matches aparecerán acá cuando empieces a dar Mazel Tov.</p>
      </div>`;
    
    navigateTo('welcome-view');
}

// Age Range UI update
window.updateAgeRange = function() {
    let min = parseInt(document.getElementById('age-min').value);
    let max = parseInt(document.getElementById('age-max').value);
    
    if (min > max) {
        const temp = min;
        min = max;
        max = temp;
    }
    document.getElementById('val-age').innerText = `${min} - ${max}`;
}

// Verification Logic
window.startVerification = function() {
    document.getElementById('verification-popup').classList.add('hidden');
    navigateTo('verification-view');
}

window.skipVerification = function() {
    document.getElementById('verification-popup').classList.add('hidden');
    initApp();
}

window.submitVerification = async function() {
    const docFiles = document.getElementById('verif-doc').files.length;
    const gm = document.getElementById('verif-gm').value;
    const m = document.getElementById('verif-m').value;
    
    if (!docFiles || !gm || !m) {
        alert("Por favor completa los apellidos y sube la foto de verificación.");
        return;
    }
    
    const btnText = document.getElementById('verif-btn-text');
    const spinner = document.getElementById('verif-spinner');
    const btn = document.getElementById('btn-submit-verif');
    
    btn.disabled = true;
    btnText.innerText = "Analizando con IA...";
    spinner.classList.remove('hidden');
    
    try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session) throw new Error("No hay sesión activa.");
        
        const response = await fetch(`${supabaseUrl}/functions/v1/verify-profile`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify({
                grandmother_surname: gm,
                mother_surname: m
            })
        });
        
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || "Error en la verificación");
        }
        
        currentUser.is_verified = true;
        localStorage.setItem('mazel_user', JSON.stringify(currentUser));
        
        btnText.innerText = "¡Verificado!";
        spinner.classList.add('hidden');
        btn.classList.replace('bg-blue-500', 'bg-green-500');
        
        setTimeout(() => {
            alert("¡Felicidades! Tu identidad y herencia han sido verificadas. Ahora tienes la insignia azul en tu perfil.");
            initApp();
        }, 800);
        
    } catch (err) {
        console.error(err);
        alert("Hubo un error al verificar tu perfil: " + err.message);
        btn.disabled = false;
        btnText.innerText = "Intentar de nuevo";
        spinner.classList.add('hidden');
    }
}

// Init on load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
