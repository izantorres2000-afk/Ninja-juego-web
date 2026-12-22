# Bot de Discord de Seventh Gate

Cloudflare Worker sin dependencias. Monta el servidor (`/montar`), borra los canales antiguos con
confirmación (`/borrar-antiguo`) y hace el examen de la aldea, con las preguntas y puntos de `scripts/ui/examen.gd`.

- Secreto que necesita: `DISCORD_TOKEN` (nunca en este repositorio).
- Tras publicar, abrir `/instalar` una vez: registra las órdenes y da el enlace para añadir el bot.
- Prueba con un Discord simulado: `npm test`.
