# Mijndomein Energie

Precios dinámicos de electricidad y gas de tu contrato Mijndomein Energie, en Gladys. Para clientes en los Países Bajos.

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **Mijndomein Energie** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

No hace falta cuenta: los precios por hora se leen del servicio público de precios EnergyZero (nube), en el que se basan los contratos dinámicos de Mijndomein Energie. Son precios de mercado orientativos: tu factura sigue siendo la referencia.

- **Precios con IVA incluido**: con IVA (BTW), como en tu factura, o precios de mercado sin impuestos.
- **Umbral de precio bajo (€/kWh)**: la electricidad es barata por debajo de este precio (0,10 por defecto).
- **Intervalo de actualización (s)**: frecuencia de lectura de los precios (900 por defecto, mínimo 300).
- Botón **Probar el servicio de precios**: comprueba la conexión y muestra el precio actual.

## Uso

En la pestaña Descubrimiento, añade el dispositivo **Mijndomein Energie**. Tiene seis sensores (euro, con historial): electricidad ahora, próxima hora, media / mínimo / máximo del día (€/kWh) y gas ahora (€/m³). Los precios de mañana salen por la tarde.

## Escenas y paneles

**Disparadores**

- _El precio de la electricidad cruza el umbral_: se activa cuando el precio baja de tu umbral (se vuelve barata) o lo supera. Filtro por sentido. Variables: `direction`, `price`, `threshold`.
- _Los precios de mañana están disponibles_: se activa una vez al día al publicarse los precios de mañana. Variables: `average`, `lowest`, `highest`.

**Acciones**

- _Actualizar los precios de la energía_: lee los precios ahora. Salidas: `electricity_price`, `average_price`, `gas_price`.
- _Encontrar las horas más baratas_: encuentra el tramo de horas seguidas más barato (duración, inicio dentro de N horas). Salidas: `found`, `start`, `starts_in_minutes`, `average_price`, `saving_vs_now`.

**Widget**: _Precios de la energía_ muestra la curva horaria de hoy y mañana, los precios en vivo (ahora, próxima hora, gas), la hora más barata y la más cara y un botón para actualizar.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abre una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-mijndomein-energie/issues).
