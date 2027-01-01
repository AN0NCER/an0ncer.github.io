/**
 * Тело GraphQL-запроса
 * @param {string} prof - что запрашиваем: animes, userRates…
 * @param {Object} arg - аргументы
 * @param {Array<string|Object>} body - поля: ["id", { poster: ["mainUrl"] }]
 */
export function BodyGraphQl(prof, arg = {}, body = []) {
    const query = Object.entries(arg).map(([key, value]) =>
        `${key}: ${Array.isArray(value) ? `"${value}"` : value}`
    );

    //Updated parser for graphql: Recursive function
    //["id", "status", { anime: ["id", "russian", "score", { airedOn: ["year"]}] }]

    function processBodyRecursively(element) {
        if (typeof element === "object" && !Array.isArray(element)) {
            return Object.entries(element).reduce((acc, [key, value]) => {
                if (Array.isArray(value)) {
                    acc += `${key} { ${processBodyRecursively(value)} }`;
                } else if (typeof value === "object") {
                    acc += `${key} { ${processBodyRecursively(value)} }`;
                } else {
                    acc += `${key} `;
                }
                return acc;
            }, "");
        } else if (Array.isArray(element)) {
            return element.map(processBodyRecursively).join(' ');
        }
        return element;
    }

    const processedBody = body.map(processBodyRecursively);

    return { query: `{${prof}(${query.join(', ')}){${processedBody.join(' ')}}}` };
}
