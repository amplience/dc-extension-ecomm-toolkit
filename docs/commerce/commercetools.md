# Commercetools

In order to have this extension point to your Commercetools instance you need specific installation params, instance details and API access. 

[Extension Instalation Params Docs](https://amplience.com/developers/docs/integrations/extensions/register-use/#installation-parameters)

Full details can be seen in the `dc-integration-middleware` project [here](https://github.com/amplience/dc-integration-middleware/blob/main/docs/vendor/commerce/commercetools.md)

## Product Keys

Commercetools Product and Variant Keys are available through the self-hosted
middleware. Set the following instance parameters to store Product Keys:

```json
"identifier": {
    "value": "product",
    "product": "key",
    "variant": "key"
}
```

Set `value` to `variant` for string and string-array fields that should store
the selected Variant Key. Existing Product ID values remain readable, so fields
can opt into Keys without an immediate content migration.

This configuration requires `INTEGRATION_MIDDLEWARE_SERVER=1`; the
Commercetools Key lookup is performed by the server middleware.