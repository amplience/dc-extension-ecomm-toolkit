import type { CommerceCodec } from "@amplience/dc-integration-middleware";

export type ProductIdentifier = 'id' | 'key'
export type VariantIdentifier = 'id' | 'key' | 'sku'

export type IdentifierConfig = {
    value?: 'product' | 'variant'
    product?: ProductIdentifier
    variant?: VariantIdentifier
}

export interface ExtParameters {
    instance: InstanceParams;
    installation: CommerceCodec
}

export type InstanceParams = {
    label: string
    view: string
    data: string
    type: string
    identifier?: IdentifierConfig
}

export interface FieldModel {
    title: string;
    type: string;
    control: string;
    format: string;
    minLength: number;
    maxLength: number;
}