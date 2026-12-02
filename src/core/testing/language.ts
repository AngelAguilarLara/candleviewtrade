/**
 * Solo para tests. Requisito del usuario: los textos son lectura educativa, nunca recomendación.
 * Ningún texto de la app puede usar imperativos de inversión ni valoraciones ("fuerte" sugiere certeza).
 */
export const FORBIDDEN = /\b(compra|compre|compres|vende|venda|vendas|entra|entre en|sal|salte|oportunidad|objetivo|stop|barato|caro|seguro|segura|garantiza|garantizado|fuerte|fuertes)\b/i;
