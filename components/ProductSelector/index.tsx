import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
    Autocomplete,
    TextField,
    Typography,
    Dialog,
    Card,
    CardContent,
    Backdrop,
    CircularProgress,
    IconButton,
    ImageList,
    Pagination,
    Tabs,
    Tab,
    Box,
    PaginationItem,
} from '@mui/material'
import { createTheme, ThemeProvider } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search'
import ProductTile from '../ProductTile'
import SortableList from '../SortableList'
import { AmpSDKProps } from '../../lib/models/treeItemData'
import { isEqual } from 'lodash'

import { PageCache } from '@amplience/dc-integration-middleware'
import type { Product } from '@amplience/dc-integration-middleware'
import { Utils } from '../../lib/util'
import type {
    IdentifiedProduct,
    SelectedProduct
} from '../../lib/models/treeItemData'
import {
    getProductIdentifier,
    getProductValue,
    getVariantIdentifier,
    resolveIdentifierConfig
} from '../../lib/productIdentifier'

interface TabPanelProps {
    children?: React.ReactNode
    index: number
    value: number
}

const PaginationTheme = createTheme({
    palette:{
        primary:{
          main: '#ecf1fc',
          light: '#ecf1fc',
          dark: '#b4bef2'
        }
      }
})

function TabPanel(props: TabPanelProps) {
    const { children, value, index, ...other } = props

    return (
        <div
            role='tabpanel'
            hidden={value !== index}
            id={`simple-tabpanel-${index}`}
            aria-labelledby={`simple-tab-${index}`}
            {...other}
        >
            {value === index && children}
        </div>
    )
}

const pageCountFromCache = (cache: PageCache<unknown>, itemsPerPage: number): [boolean, number] => {
    if (cache != null) {
        const total = cache.getTotal()
        if (total != null) {
            return [true, Math.ceil(total / itemsPerPage)]
        }

        const maxPage = cache.getMaxPage()
        if (maxPage > 0) {
            return [false, maxPage + 1]
        }
    }

    return [true, 0]
}

const ProductSelector: React.FC<AmpSDKProps> = ({ ampSDK }) => {
    const [storedValue] = useState(ampSDK.getStoredValue())
    const [mode, setMode] = useState(0)
    const [keyword, setKeyword] = useState('')
    const [loading, setLoading] = useState(true)
    const [loadingResults, setLoadingResults] = useState(false)
    const [showAlert, setShowAlert] = useState(false)
    const [alertMessage, setAlertMessage] = useState('')
    const [pageCache, setPageCache] = useState<PageCache<Product> | undefined>()
    const [results, setResults] = useState<IdentifiedProduct[]>([])
    const [lastValue, setLastValue] = useState()
    const [selectedProducts, setSelectedProducts] = useState<SelectedProduct[]>([])
    const keywordInput = useRef(null)
    const container = useRef(null)
    const [height, setHeight] = useState(200)

    const itemsPerPage = 12
    const [page, setPage] = React.useState(1)
    const [loadedPage, setLoadedPage] = React.useState(1)
    const [noOfPages, setNoOfPages] = React.useState(
        pageCountFromCache(pageCache, itemsPerPage)
    )

    const [requestInfo] = useState({ id: 0 })

    const showError = (error) => {
        setAlertMessage(Utils.errorToString(error));
        setShowAlert(true);
    }

    const handlePageChange = (event, value) => {
        setLoadingResults(true)
        setPage(value)
        const requestId = ++requestInfo.id

        pageCache?.getPage(value - 1).then(result => {
            if (requestId !== requestInfo.id) {
                // Request cancelled.
                return;
            }

            setResults(result)
            setLoadingResults(false)
            setLoadedPage(value)
            setNoOfPages(pageCountFromCache(pageCache, itemsPerPage))
        })
        .catch((e) => {
            setLoadingResults(false)
        })
    }

    const tabChange = (event: React.SyntheticEvent, newValue: number) => {
        setMode(newValue)
    }

    const setPageWithCache = (cache: PageCache<Product>, pageNum: number) => {
        setPageCache(cache)
        setLoadingResults(true)
        setPage(pageNum)
        const requestId = ++requestInfo.id

        cache.getPage(pageNum - 1).then(result => {
            if (requestId !== requestInfo.id) {
                // Request cancelled.
                return;
            }

            setResults(result)
            setLoadingResults(false)
            setLoadedPage(pageNum)
            setNoOfPages(pageCountFromCache(cache, itemsPerPage))
        })
        .catch((e) => {
            setLoadingResults(false)
        })
    }

    const searchByCategory = async (category: string) => {
        setResults([])
        if (category !== '') {
            try {
                const cache = new PageCache<Product>(ampSDK.commerceApi.getProducts.bind(ampSDK.commerceApi), {
                    category,
                    identifier: ampSDK.identifier
                } as any, itemsPerPage)

                setPageWithCache(cache, 1)
            } catch(e) {
                showError(e)
            }
        }
    }

    const searchByKeyword = async () => {
        setResults([])
        if (keywordInput.current.value !== '') {
            try {
                const cache = new PageCache<Product>(ampSDK.commerceApi.getProducts.bind(ampSDK.commerceApi), {
                    keyword: keywordInput.current.value,
                    identifier: ampSDK.identifier
                } as any, itemsPerPage)

                setPageWithCache(cache, 1);
            } catch(e) {
                showError(e) 
            }
        }
    }

    const handleKeyWordKeydown = (event: React.KeyboardEvent<HTMLElement>) => {
        if (event.keyCode === 13) {
            searchByKeyword()
            return false
        } else if (event.keyCode === 27) {
            setKeyword('')
            setResults([])
        }
    }

    const handleKeywordChange = (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        setKeyword(event.target.value)
    }

    const selectProduct = (product: IdentifiedProduct) => {
        if (
            (ampSDK?.type === 'objects' || ampSDK?.type === 'strings') &&
            ampSDK.maxItems &&
            selectedProducts.length >= ampSDK.maxItems
        ) {
            setAlertMessage(
                "You've reached the maximum amount of selectable items"
            )
            setShowAlert(true)
        } else {
            // TODO: [NOVADEV-980] Update UX to validate if user wants to add variants of a master
            const selectedValue = {
                ...product,
                deleteKey: selectedProducts.length,
                selectedVariant: product.variants[0]
            } as SelectedProduct
            let match = false
            try {
                match = selectedProducts.some(selectedProduct =>
                    getProductValue(selectedProduct, ampSDK.identifier) ===
                    getProductValue(selectedValue, ampSDK.identifier)
                )
            } catch (error) {
                showError(error)
                return
            }
            if (match) {
                setAlertMessage("You've already selected this item")
                setShowAlert(true)
            } else if (ampSDK?.type === 'string' || ampSDK?.type === 'object') {
                // For single selection, replace the selected product.
                setSelectedProducts((selectedProducts) => [
                    {
                        ...product,
                        deleteKey: selectedProducts.length,
                        selectedVariant: product.variants[0]
                    }
                ])
            } else {
                setSelectedProducts((selectedProducts) => [
                    ...selectedProducts,
                    {
                        ...product,
                        deleteKey: selectedProducts.length,
                        selectedVariant: product.variants[0]
                    }
                ])
            }
        }
    }

    const removeProduct = (productTile: SelectedProduct) => {
        setSelectedProducts(
            selectedProducts.filter(
                (p) => p.deleteKey !== productTile.deleteKey
            )
        )
    }

    const getContainerHeight = useCallback(() => {
        const newHeight = container.current.clientHeight
        setHeight(newHeight)
    }, [container])

    const updateSelected = useCallback(
        (selectedProducts) => {
            if (loading) {
                return;
            }

            if (selectedProducts.length) {
                try {
                    let result
                    switch (ampSDK?.type) {
                        case 'string':
                            result = getProductValue(
                                selectedProducts[0],
                                ampSDK.identifier
                            )
                            break
                        case 'strings':
                            result = selectedProducts.map(product =>
                                getProductValue(product, ampSDK.identifier)
                            )
                            break
                        case 'object':
                            result = {
                                id: getProductIdentifier(
                                    selectedProducts[0],
                                    ampSDK.identifier
                                ),
                                variant: getVariantIdentifier(
                                    selectedProducts[0],
                                    ampSDK.identifier
                                )
                            }
                            break
                        case 'objects':
                            result = selectedProducts.map(product => ({
                                id: getProductIdentifier(
                                    product,
                                    ampSDK.identifier
                                ),
                                variant: getVariantIdentifier(
                                    product,
                                    ampSDK.identifier
                                )
                            }))
                            break
                        default:
                            break
                    }

                    if (!isEqual(lastValue, result)) {
                        ampSDK.setValue(result)
                        setLastValue(result)
                    }
                } catch (error) {
                    showError(error)
                }
            } else if (lastValue != null) {
                ampSDK.clearValue()
                setLastValue(undefined)
            }
        },
        [ampSDK, loading, lastValue]
    )

    useEffect(() => {
        if (!mode) keywordInput.current.value = ''
        setResults([])
        setNoOfPages([true, 0])
        setLoadingResults(false)
        requestInfo.id++
    }, [mode, requestInfo])

    useEffect(() => {
        setTimeout(() => {
            getContainerHeight()
        }, 100)
    }, [results, selectedProducts, getContainerHeight])

    useEffect(() => {
        window.addEventListener('resize', getContainerHeight)

        return () => {
            window.removeEventListener('resize', getContainerHeight)
        }
    }, [getContainerHeight])

    useEffect(() => {
        ampSDK.setHeight(height + 100)
    }, [height, ampSDK])

    // Whenever selectedProducts list changes, save to dc form
    useEffect(() => {
        updateSelected(selectedProducts)
    }, [selectedProducts, updateSelected])

    // Process values stored in the dc form to put into selecteProducts
    useEffect(() => {
        const getProducts = async (
            identifiers: string
        ): Promise<IdentifiedProduct[]> => {
            if (identifiers === '') {
                return []
            }
            try { 
                const request = {
                    productIds: identifiers,
                    identifier: ampSDK.identifier
                }
                const products = await ampSDK.commerceApi.getProducts(request)
                return products.filter((product: IdentifiedProduct | null) =>
                    product !== null
                ) as IdentifiedProduct[]
            } catch(e) {
                showError(e)
                return []
            }
        }
        if (storedValue != undefined) {
            let identifiers = ''
            switch (ampSDK?.type) {
                case 'string':
                    identifiers = ampSDK.isEnforced()
                        ? storedValue.split('/').pop()
                        : storedValue
                    break
                case 'strings':
                    identifiers = storedValue.join(',')
                    break
                case 'object':
                    identifiers = storedValue.id
                    break
                case 'objects':
                    identifiers = storedValue
                        .map((product: { id: string }) => product.id)
                        .join(',')
                    break
                default:
                    break
            }
            setLoading(true)
            getProducts(identifiers).then((products) => {
                setLoading(false)
                const identifier = resolveIdentifierConfig(ampSDK.identifier)
                const usesCustomIdentifier =
                    identifier.value !== 'product' ||
                    identifier.product !== 'id' ||
                    identifier.variant !== 'sku'
                if (
                    usesCustomIdentifier &&
                    products.length < identifiers.split(',').filter(Boolean).length
                ) {
                    showError(new Error(
                        'One or more saved products could not be found using the configured identifier.'
                    ))
                }
                const selected = products.map((product, index) => {
                    const storedIdentifiers = Array.isArray(storedValue)
                        ? storedValue.map((value: any) => value?.id || value)
                        : [
                            typeof storedValue === 'string' &&
                            ampSDK.isEnforced()
                                ? storedValue.split('/').pop()
                                : storedValue?.id || storedValue
                        ]
                    const storedIdentifier = storedIdentifiers[index]
                    const storedVariant = storedValue?.variant ||
                        storedValue?.[index]?.variant
                    const selectedVariant = product.variants.find(
                        variant =>
                            variant[identifier.variant] === storedVariant ||
                            (identifier.value === 'variant' &&
                                variant[identifier.variant] === storedIdentifier) ||
                            variant.id === storedVariant ||
                            variant.key === storedVariant ||
                            variant.sku === storedVariant
                    )
                    return {
                        ...product,
                        deleteKey: index,
                        selectedVariant:
                            selectedVariant || product.variants[0]
                    }
                })

                setSelectedProducts(selected)
            })
        } else {
            setLoading(false)
        }
    }, [storedValue, ampSDK])

    return (
        <div ref={container}>
            <Dialog open={showAlert} onClose={() => setShowAlert(false)}>
                <Card variant='outlined'>
                    <CardContent style={{whiteSpace: "pre-wrap"}}>{alertMessage}</CardContent>
                </Card>
            </Dialog>
            <Backdrop
                sx={{
                    color: '#77f',
                    backgroundColor: 'rgba(200,200,200,0.6)',
                    zIndex: (theme) => theme.zIndex.drawer + 1
                }}
                open={loading}
            >
                <CircularProgress color='inherit' />
            </Backdrop>

            {/* Sortable Selected Products */}
            {selectedProducts.length ? (
                <>
                    <Typography
                        mt={1}
                        variant='h3'
                        fontSize={'12px'}
                        fontWeight={'normal'}
                        color={'#597684'}
                    >
                        Selected products
                    </Typography>
                    <SortableList
                        selectedProducts={selectedProducts}
                        dataType={ampSDK?.type}
                        identifier={ampSDK.identifier}
                        updateSelected={updateSelected}
                        removeProduct={removeProduct}
                    />
                </>
            ) : (
                <></>
            )}

            {/* Dual Mode Search */}

            <Tabs
                value={mode}
                onChange={tabChange}
                aria-label='search mode tabs'
                sx={{ marginBottom: '14px', textTransform:'none' }}
            >
                <Tab label='Keyword search' sx={{ textTransform:'none' }}/>
                <Tab label='Category search' sx={{ textTransform:'none' }}/>
            </Tabs>
            <TabPanel value={mode} index={0}>
                <Box sx={{ display: 'flex' }}>
                    <TextField
                        inputRef={keywordInput}
                        size='small'
                        sx={{ ml: 1, flex: 1, "& label":{color: '#597681'},"& fieldset": { borderColor: '#b4c0f2', borderRadius: '.5rem' }, "& fieldset:hover": { borderColor: '#b4bef2' } }}
                        label='Keyword search (esc. to clear)'
                        color='primary'
                        variant='outlined'
                        inputProps={{
                            'aria-label': 'keyword search (escape key to clear)'
                        }}
                        onKeyDown={handleKeyWordKeydown}
                        onChange={handleKeywordChange}
                        value={keyword}
                    />
                    <IconButton
                        type='button'
                        onClick={searchByKeyword}
                        sx={{ ml: '5px', p: '8px',color:'#597684' }}
                        aria-label='search'
                    >
                        <SearchIcon />
                    </IconButton>
                </Box>
            </TabPanel>
            <TabPanel value={mode} index={1}>
                <Autocomplete
                    disablePortal
                    id='combo-box-demo'
                    size='small'
                    options={ampSDK.getValues()}
                    getOptionLabel={(option) => option.name || ''}
                    sx={{
                        width: '100%',
                        marginTop: '0',
                        paddingLeft: '8px',
                        "& label":{color: '#597681'},"& fieldset": { borderColor: '#b4c0f2', borderRadius: '.5rem' }, "& fieldset:hover": { borderColor: '#b4bef2' } 
                    }}
                    value={storedValue}
                    onChange={(event, val) => {
                        if (val !== null) {
                            console.log("VALUE", val)
                            searchByCategory(val)
                        }
                    }}
                    onClose={() => {
                        ampSDK.setHeight(Math.max(height + 100, 260))
                    }}
                    onOpen={() => {
                        ampSDK.setHeight(Math.max(height + 100, 540))
                    }}
                    renderInput={(params) => (
                        <TextField {...params} label={ampSDK.label} />
                    )}
                />
            </TabPanel>

            <div style={{position: 'relative'}}>
                <Backdrop
                    sx={{
                        color: '#77f',
                        backgroundColor: 'rgba(200,200,200,0.6)',
                        zIndex: (theme) => theme.zIndex.drawer + 1,
                        position: 'absolute'
                    }}
                    open={loadingResults}
                >
                    <CircularProgress color='inherit' />
                </Backdrop>
                {/* Search Results */}
                {noOfPages[1] > 0 ? (
                    <>
                        <Typography
                            mt={2}
                            variant='h3'
                            fontSize={'12px'}
                            fontWeight={'normal'}
                            color={'#597684'}
                        >
                            Search results (click to select products)
                        </Typography>
                        <ImageList
                            sx={{
                                width: '100%',
                                display: 'flex',
                                flexWrap: 'wrap'
                            }}
                            gap={10}
                            rowHeight={140}
                        >
                            {results
                                .map((product: any, index: number) => {
                                    return (
                                        <ProductTile
                                            key={
                                                index +
                                                loadedPage * itemsPerPage +
                                                product.id
                                            }
                                            dataType={ampSDK?.type}
                                            identifier={ampSDK.identifier}
                                            size={140}
                                            product={product}
                                            selectProduct={selectProduct}
                                        />
                                    )
                                })}
                        </ImageList>
                        {noOfPages[1] > 1 && (
                            <ThemeProvider theme={PaginationTheme}>
                                <Pagination
                                    count={noOfPages[1]}
                                    page={page}
                                    color="primary"
                                    onChange={handlePageChange}
                                    defaultPage={1}
                                    
                                    renderItem={(item) => <div style={{display: 'flex'}}>
                                        <PaginationItem {...item} />
                                        {!noOfPages[0] && item.type === 'page' && item.page === noOfPages[1] && <PaginationItem type="end-ellipsis" />}
                                    </div>}
                                />
                            </ThemeProvider>
                        )}
                    </>
                ) : (
                    <></>
                )}
            </div>
        </div>
    )
}

export default ProductSelector
