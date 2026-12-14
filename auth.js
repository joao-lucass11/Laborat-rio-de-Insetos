// =================================================
// ENTOMOLAB — AUTENTICAÇÃO E CADASTRO (SUPABASE)
// =================================================

const alertaEl = document.getElementById("auth-alerta");

function mostrarAlerta(mensagem, tipo = "erro") {
    if (!alertaEl) {
        alert(mensagem);
        return;
    }
    alertaEl.textContent = mensagem;
    alertaEl.className = `alerta ${tipo}`;
    alertaEl.hidden = false;
}

function limparAlerta() {
    if (!alertaEl) return;
    alertaEl.hidden = true;
    alertaEl.textContent = "";
}

// Alternar visualização de senha
document.querySelectorAll(".btn-olho").forEach((botao) => {
    botao.addEventListener("click", () => {
        const input = document.getElementById(botao.dataset.alvo);
        const icone = botao.querySelector(".material-symbols-outlined");
        if (!input || !icone) return;

        const mostrar = input.type === "password";
        input.type = mostrar ? "text" : "password";
        icone.textContent = mostrar ? "visibility_off" : "visibility";
    });
});

// =================================================
// LÓGICA DA TELA DE CADASTRO (cadastro.html)
// =================================================

const formCadastro = document.getElementById("form-cadastro");

if (formCadastro) {
    const radiosPerfil = document.querySelectorAll('input[name="perfil"]');
    const labelVinculo = document.getElementById("label-vinculo");
    const inputVinculo = document.getElementById("cad-vinculo");
    const iconeVinculo = document.getElementById("icone-vinculo");

    radiosPerfil.forEach((radio) => {
        radio.addEventListener("change", () => {
            if (!labelVinculo || !inputVinculo || !iconeVinculo) return;
            if (radio.value === "pesquisador") {
                labelVinculo.textContent = "Especialidade científica";
                inputVinculo.placeholder = "Ex: Taxonomia de Coleoptera";
                iconeVinculo.textContent = "science";
            } else {
                labelVinculo.textContent = "Equipe de campo";
                inputVinculo.placeholder = "Ex: Equipe Cerrado";
                iconeVinculo.textContent = "groups";
            }
        });
    });

    formCadastro.addEventListener("submit", async (e) => {
        e.preventDefault();
        limparAlerta();

        if (typeof supabaseClient === "undefined") {
            mostrarAlerta("Erro de conexão: verifique se supabase.js foi carregado.");
            return;
        }

        const perfil = document.querySelector('input[name="perfil"]:checked')?.value || "coletor";
        const nome = document.getElementById("cad-nome").value.trim();
        const vinculo = document.getElementById("cad-vinculo").value.trim();
        const email = document.getElementById("cad-email").value.trim().toLowerCase();
        const contato = document.getElementById("cad-contato").value.trim();
        const senha = document.getElementById("cad-senha").value;
        const confirmar = document.getElementById("cad-confirmar").value;

        if (!nome || !vinculo || !email || !contato || !senha) {
            mostrarAlerta("Preencha todos os campos obrigatórios.");
            return;
        }

        if (senha.length < 6) {
            mostrarAlerta("A senha deve ter pelo menos 6 caracteres.");
            return;
        }

        if (senha !== confirmar) {
            mostrarAlerta("As senhas digitadas não coincidem.");
            return;
        }

        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password: senha,
            options: {
                data: {
                    nome,
                    perfil,
                    vinculo,
                    contato
                }
            }
        });

        if (error) {
            mostrarAlerta("Erro ao cadastrar: " + error.message);
            return;
        }

        if (!data.session) {
            mostrarAlerta("Conta criada! Desative 'Confirm email' em Authentication > Providers > Email no Supabase ou faça login.");
            return;
        }

        mostrarAlerta("Cadastro realizado com sucesso! Entrando no painel...", "sucesso");
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 500);
    });
}

// =================================================
// LÓGICA DA TELA DE LOGIN (login.html)
// =================================================

const formLogin = document.getElementById("form-login");

if (formLogin) {
    formLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        limparAlerta();

        if (typeof supabaseClient === "undefined") {
            mostrarAlerta("Erro de conexão: verifique se supabase.js foi carregado.");
            return;
        }

        const email = document.getElementById("login-email").value.trim().toLowerCase();
        const senha = document.getElementById("login-senha").value;

        if (!email || !senha) {
            mostrarAlerta("Informe seu e-mail e sua senha.");
            return;
        }

        const { error } = await supabaseClient.auth.signInWithPassword({
            email,
            password: senha
        });

        if (error) {
            mostrarAlerta("E-mail ou senha incorretos (" + error.message + ").");
            return;
        }

        mostrarAlerta("Acesso autorizado! Abrindo painel...", "sucesso");
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 400);
    });

    const btnDemo = document.getElementById("btn-demo");
    if (btnDemo) {
        btnDemo.addEventListener("click", async () => {
            limparAlerta();
            const emailDemo = "mariana@entomolab.com";
            const senhaDemo = "123456";

            let { error } = await supabaseClient.auth.signInWithPassword({
                email: emailDemo,
                password: senhaDemo
            });

            if (error) {
                const cadastroDemo = await supabaseClient.auth.signUp({
                    email: emailDemo,
                    password: senhaDemo,
                    options: {
                        data: {
                            nome: "Mariana Costa",
                            perfil: "pesquisador",
                            vinculo: "Entomologia & Biodiversidade",
                            contato: "(63) 99912-3400"
                        }
                    }
                });
                if (cadastroDemo.error) {
                    mostrarAlerta("Não foi possível iniciar a conta demo: " + cadastroDemo.error.message);
                    return;
                }
            }

            mostrarAlerta("Acessando painel com conta de demonstração...", "sucesso");
            setTimeout(() => {
                window.location.href = "dashboard.html";
            }, 400);
        });
    }
}