let INCOGNITO = false;

class _Private{
    set INCOGNITO(val) {
        if (typeof val !== 'boolean') return;

        INCOGNITO = val;
        document.body.classList.toggle('-privatemod', val);
    }

    get INCOGNITO(){
        return INCOGNITO;
    }
}

export const Private = new _Private();