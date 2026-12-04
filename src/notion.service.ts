import { Between, MoreThanOrEqual, Repository } from 'typeorm'
import { SalDocuments } from './csm-sale/csm-sale.entity'
import { ComCompanies } from './csm-company/csm-company.entity'
import { getDatasource } from './datasources'
import { groupByNodes } from './acl-companies.service'

const NOTION_ACCESS_TOKEN = process.env.NOTION_ACCESS_TOKEN
const NOTION_WAREHOUSES_DATABASE_ID = process.env.NOTION_WAREHOUSES_DATABASE_ID
const NOTION_CLIENTS_DATABASE_ID = process.env.NOTION_CLIENTS_DATABASE_ID
const NOTION_API_URL = 'https://api.notion.com/v1'
const DEFAULT_NOTION_VERSION = '2022-06-28'

function transformPropsNotion(row: Record<string, any>): Record<string, null | number | string> {
	const war = {}
	const properties = row.properties
	for (const column in properties) {
		const valueContent = properties[column][properties[column].type]
		const columnType = properties[column].type

		if (valueContent === null || valueContent === undefined) {
			war[column] = null
			continue
		}

		if (columnType === 'rollup') {
			// console.log(column,properties[column]);
			if (!valueContent.array[0]) {
				war[column] = null
				continue
			}
			const typeRollup = valueContent.array[0].type

			war[column] = valueContent.array[0][typeRollup] ?? null
			continue
		}
		if (columnType === 'formula') {
			// console.log(column,properties[column]);

			const typeFormula = valueContent.type

			war[column] = valueContent[typeFormula] ?? null
			continue
		}
		if (Array.isArray(valueContent)) {
			war[column] = valueContent.map((c) => c.plain_text).join('  ')
			continue
		}
		if (typeof valueContent === 'object') {
			war[column] = valueContent.start ?? valueContent.name
			continue
		}

		war[column] = properties[column][properties[column].type]
	}
	// console.log('ROW', JSON.stringify(row), war);
	return { pageId: row.id, props: war } as any
}

async function listWarehouses(
	pageSize: number,
	startCursor?: string | null
): Promise<{ items: any[]; nextCursor?: string | null }> {
	console.log(`REQUESTING_WAREHOUSES_${pageSize}_${startCursor}`)

	const requestBody: any = {
		page_size: pageSize
	}

	if (startCursor && startCursor?.trim() !== '') {
		requestBody.start_cursor = startCursor
	}

	try {
		const url = `${NOTION_API_URL}/databases/${NOTION_WAREHOUSES_DATABASE_ID}/query?filter_properties=tVcw&filter_properties=title`
		const res = await fetch(url, {
			body: JSON.stringify(requestBody),
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${NOTION_ACCESS_TOKEN}`,
				'Notion-Version': DEFAULT_NOTION_VERSION
			}
		})

		if (!res.ok) {
			const errorBody = await res.text()
			console.error('FETCH_ERROR', url, errorBody)
			throw new Error('FETCH_ERROR')
		}

		const responseBody = (await res.json()) as unknown as { results: any[]; next_cursor: string }
		// console.log({ responseBody });

		return {
			items: responseBody.results.map((i) => transformPropsNotion(i)),
			nextCursor: responseBody.next_cursor
		}
	} catch (_error) {
		const error = _error as Error
		console.error('LIST_WAREHOUSES_ERROR', error)
		throw error
	}
}

async function listCompanies(
	pageSize: number,
	startCursor?: string | null
): Promise<{ items: any[]; nextCursor?: string | null }> {
	console.log(`REQUESTING_COMPANIES_${pageSize}_${startCursor}`)

	const requestBody: any = {
		page_size: pageSize
	}

	if (startCursor && startCursor?.trim() !== '') {
		requestBody.start_cursor = startCursor
	}

	const propsSelected = ['%5Edo%5D', 'title']
	const queryPropsSelected = propsSelected.map((propId) => `filter_properties=${propId}`).join('&')

	try {
		const url = `${NOTION_API_URL}/databases/${NOTION_CLIENTS_DATABASE_ID}/query?${queryPropsSelected}`
		const res = await fetch(url, {
			body: JSON.stringify(requestBody),
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${NOTION_ACCESS_TOKEN}`,
				'Notion-Version': DEFAULT_NOTION_VERSION
			}
		})

		if (!res.ok) {
			const errorBody = await res.text()
			console.error('FETCH_ERROR', url, errorBody)
			throw new Error('FETCH_ERROR')
		}

		const responseBody = (await res.json()) as unknown as { results: any[]; next_cursor: string }

		return {
			items: responseBody.results.map((i) => transformPropsNotion(i)),
			nextCursor: responseBody.next_cursor
		}
	} catch (_error) {
		const error = _error as Error
		console.error('LIST_COMPANIES_ERROR', error)
		throw error
	}
}

async function findCompanyByAclCode(aclCode: string): Promise<{ items: any[]; nextCursor?: string | null }> {
	console.log(`REQUESTING_COMPANIES_${aclCode}`)

	const filter: any = {
		and: [
			{
				property: 'ACL',
				rich_text: {
					equals: String(aclCode)
				}
			}
		]
	}

	const requestBody: any = {
		page_size: 2,
		filter
	}

	const propsSelected = ['%5Edo%5D', 'title', '%3FYJX', 'rO%3EV', '%3Ce%5Es']
	const queryPropsSelected = propsSelected.map((propId) => `filter_properties=${propId}`).join('&')

	try {
		const url = `${NOTION_API_URL}/databases/${NOTION_CLIENTS_DATABASE_ID}/query?${queryPropsSelected}`
		const res = await fetch(url, {
			body: JSON.stringify(requestBody),
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${NOTION_ACCESS_TOKEN}`,
				'Notion-Version': DEFAULT_NOTION_VERSION
			}
		})

		if (!res.ok) {
			const errorBody = await res.text()
			console.error('FETCH_ERROR', url, errorBody)
			throw new Error('FETCH_ERROR')
		}

		const responseBody = (await res.json()) as unknown as { results: any[]; next_cursor: string }

		return {
			items: responseBody.results.map((i) => transformPropsNotion(i)),
			nextCursor: responseBody.next_cursor
		}
	} catch (_error) {
		const error = _error as Error
		console.error('FIND_COMPANY_BY_ACL_CODE_ERROR', error)
		throw error
	}
}

async function findWarehouseById(warehouseId: string) {
	const bodyReq = JSON.stringify({
		filter: {
			and: [
				{
					property: 'id Tienda',
					rich_text: {
						equals: String(warehouseId)
					}
				}
			]
		}
	})
	try {
		const url = `${NOTION_API_URL}/databases/${NOTION_WAREHOUSES_DATABASE_ID}/query?filter_properties=tVcw&filter_properties=title`
		const res = await fetch(url, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${NOTION_ACCESS_TOKEN}`,
				'Notion-Version': DEFAULT_NOTION_VERSION
			},
			body: bodyReq
		})

		if (!res.ok) {
			const errorBody = await res.text()
			console.error('FETCH_ERROR', url, errorBody)
			throw new Error('FETCH_ERROR')
		}

		const responseBody = await res.json()
		return responseBody
	} catch (_error) {
		const error = _error as Error
		console.error('FIND_WAREHOUSE_BY_ID_ERROR', error)
		throw error
	}
}

async function findRubros() {
	try {
		const url = `${NOTION_API_URL}/databases/${NOTION_CLIENTS_DATABASE_ID}`
		const res = await fetch(url, {
			headers: {
				Authorization: `Bearer ${NOTION_ACCESS_TOKEN}`,
				Accept: 'application/json',
				'Notion-Version': DEFAULT_NOTION_VERSION
			}
		})

		if (!res.ok) {
			const errorBody = await res.text()
			console.error('FETCH_ERROR', url, errorBody)
			throw new Error('FETCH_ERROR')
		}

		const responseBody = (await res.json()) as unknown as { properties: any }
		// console.log(responseBody.properties);

		return responseBody.properties['NEGOCIO'].select.options
	} catch (_error) {
		const error = _error as Error
		console.error('FIND_RUBROS_ERROR', error)
		throw error
	}
}

async function getNotionWarehousesMap() {
	const notionWarehousesMap = new Map()
	const pageSize = 100
	let startCursor: string | undefined | null
	do {
		const res = await listWarehouses(pageSize, startCursor)

		const notionWarehouses = res.items
		startCursor = res.nextCursor

		for (const nw of notionWarehouses) {
			notionWarehousesMap.set(nw.props['id Tienda'], nw.pageId)
		}
		await Bun.sleep(350)
	} while (startCursor)

	return notionWarehousesMap
}

async function getNotionCompaniesMap() {
	const notionCompaniesMap = new Map()

	const pageSize = 100
	let startCursor: string | undefined | null
	do {
		const res = await listCompanies(pageSize, startCursor)

		const notionCompanies = res.items
		startCursor = res.nextCursor

		for (const nc of notionCompanies) {
			notionCompaniesMap.set(nc.props['ACL'], nc.pageId)
		}
		await Bun.sleep(350)
	} while (startCursor)

	return notionCompaniesMap
}

async function getDataWC(salesRepo: Repository<SalDocuments>, companiesRepo: Repository<ComCompanies>) {
	const limitDate = new Date()
	limitDate.setDate(limitDate.getDate() - 30)
	const limitDateTs = limitDate.getTime()

	const companies = await companiesRepo.find({
		select: {
			id: true,
			aclCode: true,
			aclId: true
		}
	})

	const companiesMap = new Map(companies.map((c) => [c.id, c]))

	const warehousesSalesMap: Map<string, { uid: string; amount: number; quantity: number; lastSaleTs: number }> =
		new Map()
	const companiesSalesMap: Map<string, { aclCode: string; amount: number; quantity: number; lastSaleTs: number }> =
		new Map()

	const chunkSize = 50000

	const firstSale = await salesRepo.findOne({
		where: {
			creationDateNumber: MoreThanOrEqual(limitDateTs)
		},
		select: { id: true },
		order: { id: 'ASC' }
	})

	if (!firstSale || !firstSale.id) {
		throw new Error('MISSING_FIRST_SALE')
	}

	const lastSale = await salesRepo.findOne({
		where: {},
		select: { id: true },
		order: { id: 'DESC' }
	})

	if (!lastSale || !lastSale.id) throw new Error('MISSING_FIRST_SALE')

	const firstId = firstSale.id
	const lastId = lastSale.id

	console.log(`ANALYZING_SALES_ROWS_${lastSale.id}-${firstSale.id}=>${lastSale.id - firstSale.id}`)

	if (lastSale.id - firstSale.id <= 0) {
		throw new Error('MISSING_ROWS')
	}

	const chunksCount = (lastId - firstId) / chunkSize

	for (let i = 0; i <= chunksCount; i++) {
		const fromId = i * chunkSize + firstId
		const toId = Math.floor(chunksCount) === i ? lastId : i * chunkSize + chunkSize + firstId - 1

		const sales = await salesRepo.find({
			where: { id: Between(fromId, toId) },
			select: {
				amount: true,
				warehouseId: true,
				companyId: true,
				creationDateNumber: true,
				salTypeDocumentId: true,
				salStatesId: true
			}
		})

		if (!sales || !sales.length) continue
		for (const sale of sales) {
			if (sale.salTypeDocumentId === 4) continue
			if (sale.salStatesId === 3 || sale.salStatesId === 5) continue
			if (!sale.companyId) continue
			if (!sale.warehouseId) continue

			const company = companiesMap.get(sale.companyId)
			if (!company?.aclId) continue
			const createdAt = Number(sale.creationDateNumber ?? 0)

			const warehouseUid = `${company.aclCode} - ${sale.warehouseId}`
			const aclCode = `${company.aclCode}`
			if (!warehousesSalesMap.has(warehouseUid)) {
				warehousesSalesMap.set(warehouseUid, {
					amount: 0,
					quantity: 0,
					uid: warehouseUid,
					lastSaleTs: 0
				})
			}
			if (!companiesSalesMap.has(aclCode)) {
				companiesSalesMap.set(aclCode, { aclCode, amount: 0, quantity: 0, lastSaleTs: 0 })
			}

			const wsd = warehousesSalesMap.get(warehouseUid)
			if (!wsd) continue

			wsd.lastSaleTs = Math.max(wsd.lastSaleTs, createdAt)
			if (createdAt >= limitDateTs) {
				wsd.amount += Number(sale.amount ?? 0)
				wsd.quantity += 1
			}

			const csd = companiesSalesMap.get(aclCode)
			if (!csd) continue

			csd.lastSaleTs = Math.max(csd.lastSaleTs, createdAt)
			if (createdAt >= limitDateTs) {
				csd.amount += Number(sale.amount ?? 0)
				csd.quantity += 1
			}
		}
		console.log(
			`[${new Date().toISOString()}] 📥 Rows scanned in interval ${fromId} - ${toId} completed ${sales.length}`
		)
	}

	console.log(
		`[${new Date().toISOString()}] NOTION_UPDATER:data_sizes COMPANIES:${companiesSalesMap.size} WAREHOUSES:${warehousesSalesMap.size}`
	)

	return {
		companies: companiesSalesMap,
		warehouses: Array.from(warehousesSalesMap.values())
	}
}

type NotionProperty = Record<string, unknown>
type NotionProperties = Record<string, NotionProperty>
type NotionPageUpdate = { pageId: string; properties: NotionProperties }

async function updatePage(pageId: string, properties: NotionProperties) {
	try {
		if (!pageId.trim()) throw new Error('MISSING_OR_INVALID_PAGE_ID')

		const body = JSON.stringify({ properties })
		const url = `${NOTION_API_URL}/pages/${pageId}`

		const res = await fetch(url, {
			method: 'PATCH',
			body,
			headers: {
				Authorization: `Bearer ${NOTION_ACCESS_TOKEN}`,
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'Notion-Version': DEFAULT_NOTION_VERSION
			}
		})

		if (!res.ok) {
			const errorBody = await res.text()
			console.error('FETCH_ERROR', url, errorBody)
			throw new Error('FETCH_ERROR')
		}

		const resBody = await res.json()

		return resBody
	} catch (_error) {
		const error = _error as Error
		console.error('UPDATE_PAGE_ERROR', error)
		throw error
	}
}

async function updatePages(updates: NotionPageUpdate[], rateLimit: { lastStart: number }) {
	const active = new Map<string, Promise<void>>()
	let firstError: unknown
	let failed = false

	try {
		for (const { pageId, properties } of updates) {
			// Preserve ordering if the same page appears more than once.
			if (active.has(pageId)) await active.get(pageId)
			while (active.size >= 3) await Promise.race(active.values())
			const delay = 350 - (Date.now() - rateLimit.lastStart)
			if (delay > 0) await Bun.sleep(delay)
			if (failed) break

			rateLimit.lastStart = Date.now()
			const request = updatePage(pageId, properties)
				.then(() => {})
				.catch((error) => {
					if (!failed) firstError = error
					failed = true
				})
				.finally(() => {
					active.delete(pageId)
				})
			active.set(pageId, request)
		}
	} finally {
		await Promise.all(active.values())
	}
	if (failed) throw firstError
}

export async function updateNotionData(csmNodes: string[]) {
	const nWarehouseMap = await getNotionWarehousesMap()
	const nCompaniesMap = await getNotionCompaniesMap()
	const now = new Date()
	const rateLimit = { lastStart: 0 }

	const aclCompanies = await groupByNodes(csmNodes)
	for (const csmNode of csmNodes) {
		const datasource = getDatasource(csmNode)
		const salesRepo = datasource.sales.getRepository(SalDocuments)
		const csmCompanyRepo = datasource.sales.getRepository(ComCompanies)

		const salesData = await getDataWC(salesRepo, csmCompanyRepo)

		const nodeCompanies = aclCompanies[csmNode]
		if (!nodeCompanies) {
			console.log(`MISISNG_ACL_COMPANIES_NODE_${csmNode}`)
			continue
		}
		const updates: NotionPageUpdate[] = []
		for (const aclCompany of nodeCompanies) {
			const pageId = nCompaniesMap.get(aclCompany.code)
			const companyData = salesData.companies.get(aclCompany.code)
			if (!companyData) {
				console.log(`NOTION_UPDATER:company_data_missing ${aclCompany.code} - ${aclCompany.name}`)
			}
			if (!pageId) {
				console.log(`NOTION_UPDATER:company_notion_not_exist ${aclCompany.code} - ${aclCompany.name}`)
				continue
			}
			console.log(`NOTION_UPDATER:UPDATING_COMPANY_${pageId}_${aclCompany.code} => ${companyData?.quantity ?? 0}`)

			const props: NotionProperties = {
				'Cantidad de ventas ultimo mes': {
					number: companyData?.quantity ?? 0
				},
				'ULT ACTUALIZACION': {
					date: { start: now.toISOString() }
				},
				'Fecha ultima consulta': {
					date: { start: now.toISOString() }
				},
				'Total venta ultimo mes': {
					number: companyData?.amount ?? 0
				}
			}
			if (companyData) {
				props['Fecha ultima venta'] = {
					date: { start: new Date(companyData.lastSaleTs).toISOString() }
				}
			}
			updates.push({ pageId, properties: props })
		}

		for (const warehouseData of salesData.warehouses) {
			const pageId = nWarehouseMap.get(warehouseData.uid)

			if (!pageId) continue
			console.log(`NOTION_UPDATER:UPDATING_WAREHOUSE_${pageId}_${warehouseData.uid} => ${warehouseData.quantity}`)

			updates.push({
				pageId,
				properties: {
					'Cantidad de ventas ultimo mes': {
						number: warehouseData.quantity
					},
					'Fecha ultima actualizacion': {
						date: { start: now.toISOString() }
					},
					'Total venta ultimo mes': {
						number: warehouseData.amount
					}
				}
			})
		}
		await updatePages(updates, rateLimit)
	}

	// TODO: actualizar orders,purchases,skus
	// TODO: eliminar companies y warehouses que ya no existen o crear las nuevas
	// TODO: si no hay datos de un warehouse o company en el ultimo mes actualizar campos a 0
}
