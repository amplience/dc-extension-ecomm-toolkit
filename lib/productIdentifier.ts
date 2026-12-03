import type {
    IdentifierConfig,
    ProductIdentifier,
    VariantIdentifier
} from './models/extensionParams'
import type {
    IdentifiedProduct,
    SelectedProduct
} from './models/treeItemData'

export const defaultIdentifierConfig = {
    value: 'product',
    product: 'id',
    variant: 'sku'
} as const

export const resolveIdentifierConfig = (
    identifier?: IdentifierConfig
): Required<IdentifierConfig> => {
    const value = identifier?.value || defaultIdentifierConfig.value
    const product = identifier?.product || defaultIdentifierConfig.product
    const variant = identifier?.variant || defaultIdentifierConfig.variant

    if (value !== 'product' && value !== 'variant') {
        throw new Error(`Unsupported identifier value "${value}".`)
    }
    if (product !== 'id' && product !== 'key') {
        throw new Error(`Unsupported product identifier "${product}".`)
    }
    if (
        variant !== 'id' &&
        variant !== 'key' &&
        variant !== 'sku'
    ) {
        throw new Error(`Unsupported variant identifier "${variant}".`)
    }

    return { value, product, variant }
}

const readIdentifier = (
    value: IdentifiedProduct | IdentifiedProduct['variants'][number],
    field: ProductIdentifier | VariantIdentifier,
    entity: string
) => {
    const identifier = value[field]
    if (typeof identifier !== 'string' || identifier.length === 0) {
        throw new Error(
            `The selected ${entity} does not provide a "${field}" identifier.`
        )
    }

    return identifier
}

export const getProductValue = (
    product: SelectedProduct,
    identifier?: IdentifierConfig
) => {
    const config = resolveIdentifierConfig(identifier)
    return config.value === 'variant'
        ? readIdentifier(product.selectedVariant, config.variant, 'product variant')
        : readIdentifier(product, config.product, 'product')
}

export const getProductIdentifier = (
    product: SelectedProduct,
    identifier?: IdentifierConfig
) => readIdentifier(
    product,
    resolveIdentifierConfig(identifier).product,
    'product'
)

export const getVariantIdentifier = (
    product: SelectedProduct,
    identifier?: IdentifierConfig
) => readIdentifier(
    product.selectedVariant,
    resolveIdentifierConfig(identifier).variant,
    'product variant'
)
