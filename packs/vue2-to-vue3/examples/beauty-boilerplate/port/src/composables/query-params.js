import { isValidLimitQuery, isValidPageQuery } from '@/router/util'

// Were the local mixins prepareFetchParamsMixin and prepareQueryParamsMixin (methods only); same logic as functions (comp.14).

/**
 * main fetch params validation
 */
export function prepareFetchParams (data) {
  const obj = {}
  Object.keys(data).forEach(key => {
    if (Array.isArray((data[key])) && data[key].length) {
      obj[key] = data[key]
    }
    if (typeof data[key] === 'boolean' && data[key]) {
      obj[key] = data[key]
    }
    if (typeof data[key] === 'string' && data[key].length) {
      obj[key] = data[key]
    }
    if ((typeof data[key] === 'number') && data[key]) {
      obj[key] = data[key]
    }

    if ((key === 'limit') && !isValidLimitQuery(+data[key])) {
      delete obj[key]
    }
    if ((key === 'page') && !isValidPageQuery(+data[key])) {
      delete obj[key]
    }
  })

  return obj
}

/**
 * loop over all component props that uses in url
 * return only valid props, then you get only valid params in fetchParams(component computed prop)
 */
export function prepareQueryParams (queryPropList) {
  const result = {}
  Object.keys(queryPropList).forEach(key => {
    if (queryPropList[key]) {
      result[key] = queryPropList[key]
    }

    if ((key === 'limit') && !isValidLimitQuery(queryPropList[key])) {
      delete result[key]
    }
    if ((key === 'page') && !isValidPageQuery(queryPropList[key])) {
      delete result[key]
    }
  })

  return result
}
