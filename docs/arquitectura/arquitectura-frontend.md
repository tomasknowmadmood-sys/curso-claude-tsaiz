# Arquitectura del frontend

Los frontends de Resttek usan **Angular 21** con las funcionalidades más modernas: standalone components, signals, zoneless change detection y functional guards/interceptors.

---

## Stack Frontend

| Tecnología | Uso |
| --- | --- |
| Angular 21 | Framework principal |
| Standalone Components | Sin NgModules |
| Signals | Estado reactivo (reemplaza a RxJS en estado) |
| Zoneless | Sin `zone.js` en ningún paquete |
| Lucide Angular | Iconos |
| RxJS | Solo para HTTP. En `web-admin` y `web-empleados`, casi siempre envuelto en `firstValueFrom` dentro de un store; en `web-clientes`, los componentes consumen los `Observable` directamente con `.subscribe()` (ver "Gestión de Estado") |

---

## Estructura de un Frontend

Las tres aplicaciones son feature-based, pero **no comparten la misma estructura**.

### `web-admin` y `web-empleados`

Cada feature es autocontenida y se subdivide por tipo de fichero:

```
src/app/
├── app.component.ts       → Componente raíz (<router-outlet>)
├── app.config.ts          → Providers (DI, router, HTTP, interceptors)
├── app.routes.ts          → Rutas principales con lazy loading
├── core/
│   └── layout/            → Shell y not-found
└── features/
    └── <feature>/
        ├── <feature>.routes.ts
        ├── models/        → Interfaces y DTOs
        ├── pages/         → Componentes de página
        ├── services/      → Llamadas HTTP
        └── store/         → Estado con signals
```

### `web-clientes`

Es más pequeña y centraliza modelos y servicios en `core/` en vez de repartirlos por feature. Sus features son componentes sueltos, sin subcarpetas:

```
src/app/
├── app.ts                 → Componente raíz, se llama App (no AppComponent)
├── app.config.ts
├── app.routes.ts
├── core/
│   ├── layout/            → shell.component.ts
│   ├── models/            → dish, order, restaurant, table
│   ├── services/          → dish, order, restaurant, table
│   └── store/             → cart.store.ts, table-selection.store.ts
└── features/
    ├── cart/cart.component.ts
    ├── menu/restaurant-menu.component.ts
    ├── orders/my-orders.component.ts
    ├── orders/order-detail.component.ts
    ├── restaurants/restaurant-list.component.ts
    └── tables/table-selection.component.ts
```

El flujo del cliente es **restaurante → mesa → carta**: las tarjetas del listado llevan a `restaurants/:id/table` (selección de mesa) y la carta (`restaurants/:id`) redirige a la selección si aún no hay mesa para ese restaurante.

### Feature `tables` en `web-admin` y `web-empleados`

- `web-admin`: `features/tables/` con CRUD de mesas dentro de cada restaurante (`restaurants/:restaurantId/tables`), siguiendo el patrón de `ingredients`. Muestra el código de reserva de las mesas reservadas y deshabilita el borrado de las ocupadas.
- `web-empleados`: `features/tables/` con la pantalla "Mesas" (ruta `mesas`, visible para `camarero` y `manager`). Su `TableStore` hace polling cada 30 s como `OrderStore`, y la página cruza `Order.tableId` con `Table.id` para mostrar los pedidos activos de cada mesa ocupada.

Ninguna de las tres aplicaciones tiene carpeta `shared/` propia: lo compartido vive en `@resttek/web-shared`.

---

## Gestión de Estado: el patrón Store

Es el patrón estándar en **`web-admin` y `web-empleados`**: cada feature con datos remotos tiene su store, un servicio `providedIn: 'root'` con signals privadas expuestas como solo lectura:

```tsx
@Injectable({ providedIn: 'root' })
export class DishStore {
    private readonly service = inject(DishService)

    private readonly _dishes = signal<Dish[]>([])
    private readonly _loading = signal(false)
    private readonly _error = signal<string | null>(null)

    readonly dishes = this._dishes.asReadonly()
    readonly loading = this._loading.asReadonly()
    readonly error = this._error.asReadonly()

    async loadByRestaurant(restaurantId: string): Promise<void> {
        this._loading.set(true)
        this._error.set(null)
        try {
            this._dishes.set(await firstValueFrom(this.service.getAll(restaurantId)))
        } catch {
            this._error.set('No se pudieron cargar los platos.')
        } finally {
            this._loading.set(false)
        }
    }
}
```

**Convenciones (`web-admin` / `web-empleados`):**

- El store consume el service (que devuelve `Observable`) y lo convierte con `firstValueFrom`. Los componentes solo hablan con el store.
- El trío `loading` / `error` / datos se repite en todos.
- Tras crear o actualizar, el store actualiza la lista en memoria con `.update()` en vez de recargar.

Caso particular en `web-empleados`:

- `OrderStore` y `TableStore` añaden **polling cada 30 s** con `startPolling()` / `stopPolling()`, ya que la API no tiene websockets.

### `web-clientes`: el patrón Store casi no se usa

En `web-clientes` el patrón Store **no es la norma**: solo hay dos stores y ambos son puramente locales (sin HTTP):

- `CartStore` — vacía el carrito si añades un plato de otro restaurante, pero no envuelve ninguna llamada a la API.
- `TableSelectionStore` — guarda la mesa asignada (`restaurantId`, `tableId`, `tableNumber`) en `sessionStorage`. Va aparte del carrito porque `CartStore.clear()` se ejecuta al confirmar un pedido y la mesa debe conservarse para seguir pidiendo.

Para todo lo demás (restaurantes, carta/platos, confirmación y consulta de pedidos) los componentes de `features/` inyectan el `*Service` correspondiente directamente y llaman a sus métodos con `.subscribe({ next, error })`, sin pasar por ningún store ni por `firstValueFrom`:

- `restaurant-list.component.ts` → `RestaurantService.getAll()`
- `restaurant-menu.component.ts` → `RestaurantService.getById()` y `DishService.getByRestaurant()`
- `table-selection.component.ts` → `RestaurantService.getById()` y `TableService` (`getAll`, `getByReservationCode`, `occupy`, `claimReservation`)
- `cart.component.ts` (`confirmOrder()`) → `OrderService.createOrder()`, con el `tableId` de la mesa asignada
- `my-orders.component.ts` → `OrderService.getMyOrders()`, con **polling cada 10 s** mediante `setInterval`/`clearInterval` en el propio componente
- `order-detail.component.ts` → `OrderService.getOrderById()`, con **polling cada 5 s**, también con `setInterval`/`clearInterval` en el propio componente

---

## Librería Compartida: `@resttek/web-shared`

Centraliza todo lo que comparten los 3 frontends:

```
web-shared/src/
├── index.ts                  → Barrel exports
└── lib/
    ├── tokens.ts             → InjectionToken API_URL
    ├── auth/
    │   ├── auth.service.ts   → Login, register, logout
    │   ├── auth.store.ts     → Signal-based state (token, user)
    │   └── auth.guard.ts     → Protección de rutas
    ├── http/
    │   ├── auth.interceptor.ts   → Añade Bearer token
    │   └── error.interceptor.ts  → Maneja 401 → redirect login
    ├── components/
    │   ├── login/            → Componente de login reutilizable
    │   └── register/         → Componente de registro
    ├── assets/images/        → Imágenes copiadas al build de cada app
    └── styles/
        └── base.css          → Design system (ver aviso más abajo)
```

El paquete se consume **directamente desde el fuente**: su `package.json` apunta `main` a `src/index.ts`, sin paso de compilación. Por eso los cambios en `web-shared` requieren reiniciar el dev server del frontend.

### Exports de la Librería

```tsx
export * from './lib/tokens'
export * from './lib/auth/auth.service'
export * from './lib/auth/auth.store'
export * from './lib/auth/auth.guard'
export * from './lib/http/auth.interceptor'
export * from './lib/http/error.interceptor'
export * from './lib/components/login/login.component'
export * from './lib/components/register/register.component'
```

---

## Sistema de Autenticación

### AuthStore (Signal-based)

Estado global de autenticación usando **Angular Signals**:

```tsx
@Injectable({ providedIn: 'root' })
export class AuthStore {
    private readonly _token = signal<string | null>(localStorage.getItem('auth_token'))
    private readonly _user = signal<any>(JSON.parse(localStorage.getItem('auth_user') || 'null'))

    readonly token = this._token.asReadonly()
    readonly user = this._user.asReadonly()
    readonly isAuthenticated = computed(() => this._token() !== null)
    readonly userRole = computed(() => this._user()?.role ?? null)

    setSession(token, user) { /* localStorage + signals */ }
    clearSession() { /* limpiar localStorage + signals */ }
}
```

### AuthService

Gestiona login y registro llamando a la API:

```tsx
@Injectable({ providedIn: 'root' })
export class AuthService {
    async login(email, password) {
        const response = await firstValueFrom(
            this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, { email, password })
        )
        this.store.setSession(response.token, response.employee)
    }
}
```

### AuthGuard

Functional guard que redirige a `/login` si no hay sesión:

```tsx
export const authGuard: CanActivateFn = () => {
    const auth = inject(AuthStore)
    const router = inject(Router)
    if (auth.isAuthenticated()) return true
    return router.createUrlTree(['/login'])
}
```

---

## Interceptors HTTP

### Auth Interceptor

Añade automáticamente el token JWT a cada petición:

```tsx
export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const token = inject(AuthStore).token()
    if (!token) return next(req)
    return next(req.clone({
        setHeaders: { Authorization: `Bearer ${token}` }
    }))
}
```

### Error Interceptor

Intercepta respuestas 401 y redirige al login:

```tsx
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
    return next(req).pipe(
        catchError(error => {
            if (error.status === 401) {
                auth.clearSession()
                router.navigate(['/login'])
            }
            return throwError(() => error)
        })
    )
}
```

---

## Inyección del API_URL

Se usa un `InjectionToken` para configurar la URL base de la API:

```tsx
// web-shared/tokens.ts
export const API_URL = new InjectionToken<string>('API_URL')

// app.config.ts de cada frontend
providers: [
    { provide: API_URL, useValue: environment.apiUrl },
    // ...
]
```

En los tres `environment.ts` el valor es `'/api/v1'` (ruta relativa que resuelve el proxy), tanto en desarrollo como en producción.

> **Uso desigual.** Las tres apps proveen el token, pero solo lo **inyectan** los servicios de `web-clientes` y el `AuthService` de `web-shared`. Los servicios de `web-admin` y `web-empleados` importan `environment.apiUrl` directamente:
>
> ```tsx
> // web-clientes: inyecta el token
> private readonly apiUrl = inject(API_URL)
>
> // web-admin / web-empleados: importa el environment
> private readonly baseUrl = `${environment.apiUrl}/restaurants`
> ```
>
> El resultado es el mismo, pero solo la primera forma es sustituible en tests.

---

## Routing y Lazy Loading

Las rutas usan **lazy loading** con `loadComponent` y `loadChildren`:

```tsx
export const routes: Routes = [
    {
        path: 'login',
        loadComponent: () => import('@resttek/web-shared').then(m => m.LoginComponent)
    },
    {
        path: '',
        loadComponent: () => import('./core/layout/shell.component').then(m => m.ShellComponent),
        canActivate: [authGuard],
        children: [
            {
                path: 'restaurants',
                loadChildren: () => import('./features/restaurants/restaurants.routes')
                    .then(m => m.RESTAURANT_ROUTES)
            }
        ]
    }
]
```

El lazy loading **no es universal**: `web-clientes` carga `LoginComponent` y `RegisterComponent` de forma eager con `component:`, y `web-empleados` hace lo mismo con su `ShellComponent`.

`web-clientes` tampoco define ruta comodín `**`, así que una URL desconocida no muestra un "no encontrado".

### Parámetros de ruta: reaccionar a sus cambios

Cuando solo cambia un parámetro de la ruta (p. ej. de `restaurants/1/ingredients` a `restaurants/2/ingredients`), Angular **reutiliza la instancia del componente** y `ngOnInit` no se vuelve a ejecutar. Por eso las páginas con parámetros de ruta **no deben leerlos solo con `snapshot`**: deben suscribirse a `paramMap` (de `route` o, si el parámetro está en la ruta padre, de `route.parent`) y recargar en cada cambio:

```typescript
private readonly destroyRef = inject(DestroyRef)

ngOnInit(): void {
  this.route.parent?.paramMap
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe(params => {
      this.restaurantId = params.get('restaurantId') ?? ''
      if (this.restaurantId) this.store.loadByRestaurant(this.restaurantId)
    })
}
```

Los stores que cargan por restaurante vacían la lista al empezar y descartan las respuestas que llegan cuando el restaurante actual ya es otro, para no mostrar datos obsoletos.

### URLs profundas: `<base href="/">` obligatorio

Las tres apps deben declarar `<base href="/">` en el `<head>` de su `src/index.html`. Angular inyecta `main.js` y `styles.css` con rutas relativas. Sin esa etiqueta, al entrar directamente (o recargar) en una URL de varios segmentos como `/restaurants/rest-2/dishes`, el navegador los pide como `/restaurants/rest-2/main.js`. El servidor responde con HTML, Angular no arranca y la página se queda en blanco. Las rutas de un solo segmento (`/dashboard`) funcionan aunque falte la etiqueta, así que el fallo pasa desapercibido si se navega desde dentro de la app.

### Filtrado por Rol (web-empleados)

El filtrado por rol se resuelve **de navegación** mediante `computed()` en el `ShellComponent`, que decide qué enlaces se pintan en el menú:

```tsx
export class ShellComponent {
    readonly userRole = computed(() => this.authStore.userRole())

    readonly canSeeCocina = computed(() =>
        this.userRole() === 'cocinero' || this.userRole() === 'manager'
    )
    readonly canSeeBarra = computed(() =>
        this.userRole() === 'camarero' || this.userRole() === 'manager'
    )
    readonly canSeeSalon = computed(() =>
        this.userRole() === 'camarero' || this.userRole() === 'manager'
    )
    readonly canSeeMesas = computed(() =>
        this.userRole() === 'camarero' || this.userRole() === 'manager'
    )

    readonly defaultRoute = computed(() => { /* cocinero → /cocina, camarero → /barra */ })
}
```

El rol de gerente es `'manager'`, no `'gerente'`. La autorización real es responsabilidad de la API.

---

## Configuración de Angular

### `app.config.ts`

```tsx
export const appConfig: ApplicationConfig = {
    providers: [
        { provide: API_URL, useValue: environment.apiUrl },
        provideZonelessChangeDetection(),
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        importProvidersFrom(LucideAngularModule.pick({ ... }))
    ]
}
```

`LucideAngularModule.pick()` recibe solo los iconos que usa cada app, así que la lista es distinta en cada `app.config.ts`.

> **Zoneless**: `web-admin` y `web-empleados` llaman a `provideZonelessChangeDetection()` de forma explícita; `web-clientes` **no**. Funciona igual porque ningún paquete instala `zone.js` ni lo declara en `polyfills`, y Angular 21 opera sin zonas en ese caso. Es una inconsistencia entre apps, no un cambio de comportamiento.

### Proxy de Desarrollo

Cada frontend tiene un `proxy.conf.json` idéntico, que `npm start` aplica con `ng serve --proxy-config proxy.conf.json`:

```json
{
    "/api": {
        "target": "http://localhost:3000",
        "secure": false,
        "changeOrigin": true
    }
}
```

---

## Design System

El sistema de diseño es **dark mode** e incluye:

- **Variables CSS**: colores, radios, sombras, transiciones
- **Componentes base**: `.btn`, `.card`, `.form-control`, `.badge`, `.table`, etc.
- **Tipografía**: Inter (Google Fonts)
- **Animaciones**: `fadeIn`, `spin` (spinner)

> **No se comparte: se duplica.** Aunque existe `web-shared/src/lib/styles/base.css`, **ningún proyecto lo importa** ni se exporta desde `index.ts`. Cada aplicación tiene su propia copia en `src/styles.css`, que es lo que realmente carga Angular:
>
> | Fichero | Estado respecto a `base.css` |
> | --- | --- |
> | `web-admin/src/styles.css` | copia idéntica |
> | `web-clientes/src/styles.css` | copia idéntica |
> | `web-empleados/src/styles.css` | copia con 46 líneas propias añadidas |
>
> En la práctica hay **cuatro copias del design system** y el fichero de `web-shared` es código muerto. Al tocar un estilo común hay que replicarlo en las tres apps, o se desincronizan.
---

## Accesibilidad de formularios

Los formularios deben poder completarse y enviarse **solo con el teclado** (WCAG 2.2 AA). La referencia es el formulario de platos de `web-admin` (`features/dishes/pages/dish-form`), y su test e2e está en `e2e/dish-form-keyboard.spec.ts`.

- **`<form (ngSubmit)>` y `<button>` nativos.** El envío va en `<button type="submit">` (con `[disabled]="loading()"` mientras se guarda) y el resto de acciones en `<button type="button">`. La navegación ("Cancelar", "Volver") va en `<a routerLink>`. Nunca uses `div` con `(click)`: no recibe el foco ni responde a Enter o Espacio.
- **Una `<label for>` por control**, con un `id` en el control. Si la etiqueta no debe verse, ocúltala con la clase global `.visually-hidden`, nunca con `display: none`. Un placeholder no sustituye a la etiqueta.
- **`aria-label` en los botones de solo icono** ("Añadir ingrediente", "Quitar Harina (kg)") y `aria-hidden="true"` en los `lucide-icon` decorativos.
- **Encabezados reales** (`h1` para el título y `h2` para las secciones), no `div` con estilo.
- **Errores por campo**: valida en el cliente con las mismas reglas que la API y guarda los errores en un signal. Muestra cada error en un `<p id="<campo>-error" class="field-error">` bajo el campo y enlázalo con `[attr.aria-invalid]` y `[attr.aria-describedby]`. Marca los obligatorios con `required` y `aria-required="true"`. Lleva el foco al primer campo con error y borra el error cuando el usuario corrija el campo (`(ngModelChange)`).
- **Error de la API** en un contenedor con `role="alert"`, para que el lector de pantalla lo anuncie al aparecer.
- **Foco visible**: `styles.css` define `:focus-visible` para `a`, `button` y `.btn` (contorno de 2px con `--border-focus` y `outline-offset: 2px`). No quites el contorno con `outline: none` sin dar otro indicador. `:focus-visible` solo lo muestra al usar el teclado, no al hacer clic.
- **Gestión del foco** cuando desaparece el elemento enfocado (p. ej. al quitar un chip): llévalo a un elemento lógico (el siguiente chip o el control de alta) con `viewChild`/`viewChildren` y `afterNextRender`. Si no, el foco vuelve a `<body>`.
- **Enter dentro de subformularios** (como añadir un ingrediente): captura `(keydown.enter)` y haz `preventDefault()` para que no se envíe el formulario principal.
- **Orden de tabulación**: el del DOM, que debe coincidir con el visual. No uses `tabindex` positivos.

Los tests e2e de Playwright se ejecutan con `npm run e2e` (ver `README.md`).
