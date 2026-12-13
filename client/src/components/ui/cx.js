/** Une clases ignorando lo falsy: cx('a', cond && 'b', null) → 'a b'. */
export function cx(...parts) {
    return parts.flat(Infinity).filter(Boolean).join(' ');
}
