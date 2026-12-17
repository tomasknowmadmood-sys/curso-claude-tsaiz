import { afterNextRender, Component, ElementRef, inject, Injector, OnInit, signal, viewChild, viewChildren } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { CreateDishDto, DishCategory } from '../../models/dish.model'

type DishField = 'name' | 'price'
type DishFieldErrors = Partial<Record<DishField, string>>

@Component({
  selector: 'app-dish-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './dish-form.component.html',
  styleUrl: './dish-form.component.css'
})
export class DishFormComponent implements OnInit {
  private readonly store = inject(DishStore)
  private readonly service = inject(DishService)
  readonly ingredientStore = inject(IngredientStore)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly injector = inject(Injector)

  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput')
  private readonly priceInput = viewChild.required<ElementRef<HTMLInputElement>>('priceInput')
  private readonly ingredientSelect = viewChild.required<ElementRef<HTMLSelectElement>>('ingredientSelect')
  private readonly chipRemoveButtons = viewChildren<ElementRef<HTMLButtonElement>>('chipRemove')

  isEditing = false
  dishId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)
  fieldErrors = signal<DishFieldErrors>({})

  categories: DishCategory[] = ['entrante', 'principal', 'postre', 'bebida']

  form: CreateDishDto = {
    name: '',
    description: null,
    price: 0,
    category: 'principal',
    available: true,
    ingredients: []
  }

  newIngredientId = ''
  newIngredientQty = 1

  get pageTitle(): string {
    return this.isEditing ? 'Editar plato' : 'Nuevo plato'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/dishes`
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'entrante': 'Entrante',
      'principal': 'Principal',
      'postre': 'Postre',
      'bebida': 'Bebida'
    }
    return labels[category] ?? category
  }

  ngOnInit(): void {
    this.restaurantId = this.route.parent?.snapshot.params['restaurantId'] ?? ''
    const id = this.route.snapshot.paramMap.get('id')

    if (this.restaurantId) {
      this.ingredientStore.loadByRestaurant(this.restaurantId)
    }

    if (id && this.restaurantId) {
      this.isEditing = true
      this.dishId = id
      this.loadDish()
    }
  }

  private async loadDish(): Promise<void> {
    this.loading.set(true)
    try {
      const dish = await firstValueFrom(this.service.getById(this.restaurantId, this.dishId!))
      this.form = {
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        available: dish.available,
        ingredients: [...dish.ingredients]
      }
    } catch {
      this.error.set('No se pudo cargar el plato.')
    } finally {
      this.loading.set(false)
    }
  }

  addIngredient(): void {
    if (!this.newIngredientId || this.newIngredientQty <= 0) return
    const exists = this.form.ingredients.find(i => i.ingredientId === this.newIngredientId)
    if (exists) return

    this.form.ingredients = [
      ...this.form.ingredients,
      { ingredientId: this.newIngredientId, quantity: this.newIngredientQty }
    ]
    this.newIngredientId = ''
    this.newIngredientQty = 1
    this.ingredientSelect().nativeElement.focus()
  }

  /** Enter in the ingredient controls adds the ingredient instead of submitting the form. */
  onIngredientEnter(event: Event): void {
    event.preventDefault()
    this.addIngredient()
  }

  removeIngredient(ingredientId: string): void {
    const removedIndex = this.form.ingredients.findIndex(i => i.ingredientId === ingredientId)
    this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
    this.focusAfterRemoval(removedIndex)
  }

  /** The removed button no longer exists: move the focus to the next chip or to the selector. */
  private focusAfterRemoval(removedIndex: number): void {
    afterNextRender(() => {
      const nextButton = this.chipRemoveButtons()[removedIndex]
      const target = nextButton?.nativeElement ?? this.ingredientSelect().nativeElement
      target.focus()
    }, { injector: this.injector })
  }

  getIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientStore.ingredients().find(i => i.id === ingredientId)
    return ingredient ? `${ingredient.name} (${ingredient.unit})` : ingredientId
  }

  /** Same rules as the API (dish.service.ts): name required and price greater than 0. */
  private validate(): DishFieldErrors {
    const errors: DishFieldErrors = {}
    if (!this.form.name?.trim()) {
      errors.name = 'El nombre del plato es obligatorio'
    }
    if (!(Number(this.form.price) > 0)) {
      errors.price = 'El precio debe ser mayor que 0'
    }
    this.fieldErrors.set(errors)
    return errors
  }

  clearFieldError(field: DishField): void {
    if (!this.fieldErrors()[field]) return
    this.fieldErrors.update(({ [field]: _removed, ...rest }) => rest)
  }

  private focusFirstInvalidField(errors: DishFieldErrors): void {
    const firstInvalid = errors.name ? this.nameInput() : this.priceInput()
    firstInvalid.nativeElement.focus()
  }

  async onSubmit(): Promise<void> {
    if (this.loading()) return
    this.error.set(null)

    const errors = this.validate()
    if (errors.name || errors.price) {
      this.focusFirstInvalidField(errors)
      return
    }

    this.loading.set(true)
    try {
      if (this.isEditing && this.dishId) {
        await this.store.update(this.restaurantId, this.dishId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'dishes'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el plato.')
    } finally {
      this.loading.set(false)
    }
  }
}
