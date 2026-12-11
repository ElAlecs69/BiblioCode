// Validación de respuestas (aquí entrará la validación simbólica con Math.js/Nerdamer)
export const norm=s=>s.toLowerCase().replace(/\s|\*|·|\./g,'').replace(/²/g,'^2').replace(/³/g,'^3').replace(/⁴/g,'^4');
