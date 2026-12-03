import type { CommerceAPI, Product } from "@amplience/dc-integration-middleware";
import type { InstanceParams } from "../extensionParams";

export interface TreeItemData {
    id: string;
    name: string;
    children: TreeItemData[];
}

export interface SFCCTreeItemData {
    id: string;
    name: string;
    categories: TreeItemData[];
}

export interface DataTreeViewProps {
    treeItems: TreeItemData[];
}

export type IdentifiedVariant = Product['variants'][number] & {
    key?: string
}

export type IdentifiedProduct = Omit<Product, 'variants'> & {
    key?: string
    variants: IdentifiedVariant[]
}

export type SelectedProduct = IdentifiedProduct & {
    deleteKey: number
    selectedVariant: IdentifiedProduct['variants'][number]
}

export interface AmpSDKProps {
    ampSDK: InstanceParams & {
        getTitle: () => string
        getDescription: () => string 
        getValue: () => any
        getValues: () => any
        getStoredValue: () => any
        setValue: (value: any) => void
        setHeight: (height: number) => void
        isEnforced: () => boolean
        clearValue: () => void
        enforceValue: (value: any) => string
        commerceApi: CommerceAPI
        maxItems?: number
    }
}
