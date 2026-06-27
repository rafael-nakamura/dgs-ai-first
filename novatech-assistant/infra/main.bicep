targetScope = 'resourceGroup'

param location string = resourceGroup().location
param environment string = 'dev'
param projectName string = 'novatech'

module aiSearch 'modules/ai-search.bicep' = {
  name: 'ai-search'
  params: {
    location: location
    name: '${projectName}-search-${environment}'
  }
}

module openai 'modules/openai.bicep' = {
  name: 'openai'
  params: {
    location: location
    name: '${projectName}-openai-${environment}'
  }
}

module functions 'modules/functions.bicep' = {
  name: 'functions'
  params: {
    location: location
    name: '${projectName}-func-${environment}'
    searchEndpoint: aiSearch.outputs.endpoint
    openaiEndpoint: openai.outputs.endpoint
  }
}

module cosmos 'modules/cosmos.bicep' = {
  name: 'cosmos'
  params: {
    location: location
    name: '${projectName}-cosmos-${environment}'
  }
}

output functionAppUrl string = functions.outputs.url
output searchEndpoint string = aiSearch.outputs.endpoint
output openaiEndpoint string = openai.outputs.endpoint
