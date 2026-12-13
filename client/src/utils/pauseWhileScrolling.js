/**
 * Mientras algo se desplaza, `<html data-scrolling>`: con esa marca se pausan las
 * animaciones decorativas (index.css). En Firefox, una animación en marcha durante el
 * scroll deja los fotogramas a la mitad.
 */
export function pauseWhileScrolling() {
    const root = document.documentElement;
    let timer = 0;
    window.addEventListener('scroll', () => {
        if (!timer) root.setAttribute('data-scrolling', '');
        clearTimeout(timer);
        timer = setTimeout(() => {
            timer = 0;
            root.removeAttribute('data-scrolling');
        }, 160);
    }, { passive: true, capture: true });
}
