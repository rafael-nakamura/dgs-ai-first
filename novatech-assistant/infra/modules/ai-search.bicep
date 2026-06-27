param location string
param name string
param sku string = 'basic'

resource aiSearch 'Microsoft.Search/searchServices@2023-11-01' = {
  name: name
  location: location
  sku: { name: sku }
  properties: {
    replicaCount: 1
    partitionCount: 1
    hostingMode: 'default'
    semanticSearch: 'free'
  }
}

output endpoint string = 'https://${name}.search.windows.net'
output id string = aiSearch.id
