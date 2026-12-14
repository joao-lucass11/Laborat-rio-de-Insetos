// ===============================
// NAVEGAÇÃO, DESTAQUE E PRÉVIA
// ===============================

const btnMenu = document.getElementById("btn-menu");
const navPrincipal = document.getElementById("nav-principal");
const linksNav = document.querySelectorAll(".nav-links a");

if (btnMenu && navPrincipal) {
    btnMenu.addEventListener("click", () => {
        const aberto = navPrincipal.classList.toggle("aberto");
        btnMenu.setAttribute("aria-expanded", String(aberto));
    });

    linksNav.forEach((link) => {
        link.addEventListener("click", () => {
            linksNav.forEach((item) => item.classList.remove("ativo"));
            link.classList.add("ativo");
            navPrincipal.classList.remove("aberto");
            btnMenu.setAttribute("aria-expanded", "false");
        });
    });
}

const secoes = document.querySelectorAll("main section[id]");

if (secoes.length && linksNav.length) {
    const observador = new IntersectionObserver(
        (entradas) => {
            entradas.forEach((entrada) => {
                if (!entrada.isIntersecting) return;
                const idAtual = entrada.target.id;
                linksNav.forEach((link) => {
                    link.classList.toggle("ativo", link.getAttribute("href") === `#${idAtual}`);
                });
            });
        },
        { rootMargin: "-40% 0px -45% 0px" }
    );

    secoes.forEach((secao) => observador.observe(secao));
}

// Interação visual na prévia do painel na página inicial
document.querySelectorAll(".dash-side-item").forEach((item) => {
    item.addEventListener("click", () => {
        document.querySelectorAll(".dash-side-item").forEach((el) => el.classList.remove("ativo"));
        item.classList.add("ativo");
    });
});