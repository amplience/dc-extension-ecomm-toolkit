import { Identifiable, flattenCategories } from "@amplience/dc-integration-middleware";
import { ContentFieldExtension, init } from 'dc-extensions-sdk';
import { initCommerceApi } from "../pages/api";
import { ExtParameters, FieldModel } from "./models/extensionParams";
import _ from 'lodash'
import { categoryIdentifier, customerGroupIdentifier } from "../pages/api";

export type ValueType = Identifiable | Identifiable[] | string | string[] | null

/** The same tree, with each category's slug as its id. */
const idsFromSlugs = (categories: any[]): any[] =>
    categories.map((category) => ({ ...category, id: category.slug, children: idsFromSlugs(category.children ?? []) }))

/** The same groups, with each one's key as its id. A group without a key can't be stored, so isn't offered. */
const idsFromKeys = (groups: any[]): any[] =>
    groups.filter((group) => group.key).map((group) => ({ ...group, id: group.key }))

const amplienceSDK = async () => {
    const isEnforced = () => {
        return sdk.field.schema?.pattern
    }

    const cleanValue = (value: any) => {
        return isEnforced() ? value.split('/').pop() : value
    }

    const enforceValue = (value: any) => {
        let val = value

        if (typeof value !== 'string') {
            val = value.id
        }
        if (isEnforced()) {
            let pattern = sdk.field.schema?.pattern.split('/')
            pattern.pop()
            return `${pattern.join('/')}/${val}`
        } else {
            return val
        }
    }

    // data members
    let sdk: ContentFieldExtension = await init<ContentFieldExtension<FieldModel, ExtParameters>>({ debug: true })
    let value: any = await sdk.field.getValue()
    let storedVal: any = await sdk.field.getValue()
    let values: any[] = []
    let title: string = sdk.field.schema?.title
    let description: string = sdk.field.schema?.description
    // end

    let { instance, installation } = sdk.params as ExtParameters
    let commerceApi = await initCommerceApi(installation)

    if (instance.data === 'category') {
        // Only what a category field stores changes: product browsing keeps the platform's ids.
        let categoryTree: any[] = await commerceApi.getCategoryTree({})
        if (categoryIdentifier(installation) === 'slug') categoryTree = idsFromSlugs(categoryTree)

        if (instance.view === 'tree') {
            values = categoryTree
            if(value) value = cleanValue(value)
        }
        else {
            values = flattenCategories(categoryTree).map(cat => ({ name: `(${cat.slug}) ${cat.name}`, slug: cat.slug, id: cat.id }))

            value = instance.type === 'string' && value ? 
                (instance.view === 'multi' ? 
                    values.filter(opt => value.includes(opt.id)) : 
                    values.find(opt => cleanValue(value) === opt.id)) :
                instance.type === 'object' && value ?
                    values.find(opt => value.id === opt.id) :
                    value
        }
    } else if (instance.data === 'product') {
        let categoryTree: any[] = await commerceApi.getCategoryTree({})
        values = flattenCategories(categoryTree).map(cat => ({ name: `(${cat.slug}) ${cat.name}`, slug: cat.slug, id: cat.id }))
        value = instance.type === 'string' && value ? values.find(opt => cleanValue(value) === opt.id) : value
    }
    else { // a.data === 'customerGroups'
        values = await commerceApi.getCustomerGroups({})
        if (customerGroupIdentifier(installation) === 'key') values = idsFromKeys(values)
        value = instance.type === 'string' && value ? 
            (instance.view === 'multi' ? 
                values.filter(opt => value.includes(opt.id)) :
                values.find(opt => cleanValue(value) === opt.id)) :
            value
    }

    let ampSDK = {
        ...instance,
        getTitle: () => title,
        getDescription: () => description,
        getValue: () => value,
        getValues: () => values,
        getStoredValue: () => storedVal,

        setValue: async (newValue: ValueType) => {
            if (newValue) {
                let v: any = newValue
                if (instance.type === 'string') {
                    if (Array.isArray(newValue)) {
                        v = newValue.map(enforceValue)
                    }
                    else {
                        v = enforceValue(newValue)
                    }
                }
                await sdk.field.setValue(v)
                value = newValue
            }
        },

        clearValue: async () => {
            await sdk.field.setValue('')
            value = { name: '', id: '' }
        },

        setHeight: (height) => {
            sdk.frame.setHeight(height)
        },

        isEnforced: () => {
            return sdk.field.schema?.pattern
        },

        commerceApi: commerceApi,
        maxItems: sdk.field.schema?.maxItems
    }

    return ampSDK
}
export default amplienceSDK