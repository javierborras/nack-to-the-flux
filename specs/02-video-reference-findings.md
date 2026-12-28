# Hallazgos de Referencia de Video — Back to the Future (Part I & Part II)

Documento de consulta técnica y artística basado en el análisis cuadro a cuadro de las referencias cinematográficas:
- `F:\JaviDrive\Back_To_The_Future_1985_Delorean_Time_Machine_88_MPH_HD.mp4` (salto temporal clásico de 1985 a 88 MPH)
- `F:\JaviDrive\Delorean Overview Part II (Every On Screen Scene) - Back to the Future Part II.mp4` (compilado completo de escenas del DeLorean en *Back to the Future Part II*)

---

## 1. Detalles del Modelo 3D del DeLorean (`game/src/models/interceptor.ts`)

| Timestamp | Detalle observado | Aplicación en el motor |
|---|---|---|
| `00:05`, `01:00`, `01:36`, `01:56` | **Rejillas traseras (*rear vents*)** subdivididas en celdas (`2×3` / `2×4`), cuyo interior brilla en **ámbar/blanco cálido** al acelerar o ascender y en **cian** en crucero aéreo (`00:18`). | Se agregan listones divisorios verticales en las toberas y mezcla dinámica de emisivo (`cFluxBase` cian → `cVentWarm` ámbar cálido) cuando `thrust > 0.55`. |
| `02:08`–`02:15` | **Vientre del chasis (*underbody*)**: 4 anillos/discos blanco-azulados incandescentes bajo las ruedas plegadas + **4 rejillas emisivas verdes** alineadas en el centro inferior del chasis. | Se incorporan 4 ventilaciones emisivas verdes (`0x34d399`) en `y = 0.08` bajo el chasis y mayor brillo en los aros de sustentación de las ruedas. |
| `00:06`–`00:09`, `00:48`–`00:50` | **Despegue hover**: al plegar las ruedas salen nubes densas de vapor blanco contra el suelo y, al subir verticalmente, columnas de fuego amarillo-naranja hacia abajo. | En el Acto I de la intro (`u < 0.26`), emisión de vapor blanco horizontal y chispas cálidas descendentes durante el ascenso inicial. |
| `00:22`–`00:30` | **Patente futurista naranja con código de barras** y torre **Mr. Fusion** entre las toberas traseras. | Confirmado y alineado en la parte trasera del modelo único `vehicle`. |

---

## 2. Coreografía de Salto Temporal 88 MPH y Vuelo (`game/src/ui/intro.ts`, `game/src/render/vfx.ts`)

- **Vehículo 100 % rígido**: en ningún salto el DeLorean se deforma ni se estira (`scale = 1, 1, 1`).
- **Pre-ignición a 88 MPH**:
  - Se forma un **orbe blanco-azulado de plasma delante del paragolpes** (`fluxOrb`) alimentado por arcos eléctricos desde las esquinas frontales.
  - Se encienden **dos estelas paralelas de fuego naranja-dorado** directamente detrás de las ruedas traseras (`flames`, usando `NormalBlending` para conservar contraste tanto de día como de noche).
- **Ruptura del continuo (88 MPH)**:
  - Estalla una **corona estrellada irregular blanco-cian-azul** (`jumpBursts` + `TEX.starburst`) con 14 rayos radiales y un anillo de choque perpendicular a la trayectoria.
  - El DeLorean desaparece limpio dentro del pico del estallido, dejando las dos estelas de fuego paralelas ardiendo suspendidas en el aire.
- **Reaparición en la época siguiente**:
  - Irrupción desde el lado opuesto de la pantalla saliendo de un estallido idéntico con **estela de vapor criogénico frío** (`smoke` blanco-azulado).
- **Salto por rayo en 1955 (`02:19`–`02:23`)**:
  - Impacto de rayo eléctrico azul gigante, envolvente eléctrica en la carrocería, giro rápido sobre el eje (*barrel spin*) y **estelas de fuego curvas en espiral ("99")** al desvanecerse (`Acto II`).
- **Picado en Skyway 2015 (`00:18`–`00:21`)**:
  - Seguimiento elevado entre neblina nocturna/neón con descenso en alabeo entre balizas y tráfico aéreo.

---

## 3. Catálogo de Escenarios, Carteles y Objetos (`game/src/render/landscapes/`)

### Hill Valley 2015 (`hillValley2015.ts`)
- **Balizas flotantes de la Skyway (`00:18`–`00:19`)**: columnas suspendidas en dos hileras paralelas con **barra LED verde superior y baliza amarilla inferior** delimitando los carriles aéreos.
- **Pórtico aéreo luminoso verde (`00:20`)**: cartel elevado de autopista aérea (`"HILL VALLEY SKYWAY · PHOENIX · BOSTON · LONDON"`).
- **Bordillos LED rojo/cian y bolardos blancos (`00:40`–`00:56`)**: bordes luminosos alternados rojo/cian en las aceras junto a `"NO LANDING"` y postes cilíndricos blancos iluminados.
- **Pasarela elevada trasera (`00:37`) y parquímetros modernos (`00:34`–`00:38`)** junto a Texaco y Holomax.

### Hill Valley 1985 (`hillValley1985.ts`)
- **Pilares de piedra `LYON ESTATES` (`01:17`–`01:20`, `01:42`, `02:16`)**: columnas de mampostería en la entrada de la avenida coronadas por leones esculpidos y placas grabadas.
- **Cartel retro `LYON ESTATES` con banderines (`01:44`–`01:49`)**: valla ilustrada `"LIVE IN THE HOME OF TOMORROW TODAY!"` con guirnalda de banderines triangulares.

### Nuevo Stage: Hill Valley 1985 Alternativo (`hillValley1985Alt.ts` — `1985_alt`)
- **Inspiración (`01:31`–`01:41`)**:
  - Torre central **Biff's Pleasure Paradise Casino & Hotel** con hileras verticales de focos ámbar animados, cartel cursivo rojo/celeste **`BIFF'S`** y marquesina luminosa.
  - **Chimeneas industriales gemelas con llamaradas** en los flancos traseros.
  - Asfalto oscuro húmedo, barricadas, contenedores y fogatas en tambores metálicos junto a fachadas de casas de empeño, fianzas y bares nocturnos (`BAIL BONDS`, `PAWN & LOANS`, `BIFFCO INDUSTRIES`).

### Powerup Aero-Tabla / Hoverboard (`02:05`–`02:11`)
- Plataforma rosa fucsia (`0xec4899`) con franjas verdes/amarillas (`0x22c55e`, `0xfacc15`) y dos discos propulsores metálicos inferiores (`items.ts`).

---

## 4. Mapeo al Código y Expansión de Jugabilidad

1. **Estética e Intro**: mejoras aplicadas sobre `interceptor.ts`, `textures.ts`, `vfx.ts`, `intro.ts`, `hillValley2015.ts`, `hillValley1985.ts` y nuevo escenario `hillValley1985Alt.ts` (`1985A`).
2. **Mejoradores (Buffs) y Empeoradores (Debuffs) sin romper la mecánica de mira**:
   - **Mejoradores**: `Imán de Flujo` (amplía radio y velocidad de fijación), `Escudo Mr. Fusion` (absorbe el próximo impacto de amenaza), `Overclock 1.21 GW` (duplica puntos por captura temporalmente y suma racha), además de `Celdas Isotópicas` y `Aero-Tabla` mejorada.
   - **Empeoradores**: `Vórtice Gravitacional` (atrae la mira hacia el vórtice exigiendo compensar con el mouse o dedo) y `Mina de Sobrecarga` (impulsa instantáneamente el DeLorean +10 MPH hacia el umbral de 88 MPH), sumados a `Drones`, `Inversores` y `Almanaque`.
3. **Nuevo Mini-Modo en 2.ª/3.ª Persona — `Vuelo Temporal` (`MODE.VOYAGE`) con Mini-Mapa**:
   - Control directo del DeLorean en vuelo con mouse, dedo o teclado atravesando anillos de flujo y portales a 88 MPH entre épocas históricas y futuras (`65M A.C. Cretácico / Dinosaurios` → `1347 Edad Media` → `1885 Viejo Oeste` → `2015 Skyway Neón`), con mini-mapa radar de época y obstáculos en pantalla.
