import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://jrytrosgcfaunhxnuyjf.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpyeXRyb3NnY2ZhdW5oeG51eWpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc4NTA3MzcsImV4cCI6MjA5MzQyNjczN30.VljANh7-DimBNEz4Md4_8KVsYmHMNz--fs2uBcHaKLs';
const supabase = createClient(supabaseUrl, supabaseKey);

async function createUser() {
    const email = 'ilan@mazelmatch.com';
    const password = 'Password123!';
    
    console.log('Registrando usuario...');
    const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password
    });
    
    if (authError) {
        console.error('Error de Auth:', authError.message);
        return;
    }
    
    console.log('Usuario registrado. Creando perfil en base de datos...');
    
    const newProfile = {
        id: authData.user.id,
        email,
        full_name: 'Ilan Ezequiel',
        bio: 'Creador de Mazel Match',
        observance_level: 'Secular',
        kosher_status: false,
        shabbat_mode: false,
        gender: 'male',
        preference: 'female',
        photo_url: 'https://ui-avatars.com/api/?name=Ilan&background=random'
    };
    
    const { error: profileError } = await supabase.from('profiles').insert([newProfile]);
    
    if (profileError) {
        console.error('Error creando perfil:', profileError.message);
        return;
    }
    
    console.log('¡Cuenta creada con éxito!');
    console.log('Email:', email);
    console.log('Contraseña:', password);
}

createUser();
