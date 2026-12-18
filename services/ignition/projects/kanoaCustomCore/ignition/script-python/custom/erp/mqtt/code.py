import threading
import re
import time

import java.lang
import java.net
import java.util.UUID
from xml.dom import minidom


LOGGER_NAME = 'custom.erp.mqtt'
INBOUND_TAG_PATH = '[MQTT Engine]ERP/Receiving/training-plant/erp/receiving/orders/Orders'
LOCAL_PAYLOAD_TAG_PATH = '[Kanoa]erpMqtt/tags/LastOrderPayload'
CIRRUS_NAMESPACE_NAME = 'ERP Receiving Orders'
CONFIRMATION_NAMESPACE_NAME = 'ERP Receiving Confirmations'
CIRRUS_SERVER_SET = 'Default Set'
COMP_PENDING_META = 'mqttCompPending'
COMP_SENT_META = 'mqttCompSent'
STRT_PENDING_META = 'mqttStrtPending'
STRT_SENT_META = 'mqttStrtSent'

HEADER_COLUMNS_XML = """    <ReceivingOrderHeader_Columns>
      <Column Description="" MaxRange="1" MinRange="0" Name="MessageID" SQLDataType="1" SourceColumn="MessageID" />
      <Column Description="" MaxRange="1" MinRange="0" Name="Status" SQLDataType="1" SourceColumn="Status" />
      <Column Description="" MaxRange="1" MinRange="0" Name="RcvngOrderNum" SQLDataType="1" SourceColumn="RcvngOrderNum" />
      <Column Description="" MaxRange="1" MinRange="0" Name="RcvngOrderType" SQLDataType="1" SourceColumn="RcvngOrderType" />
      <Column Description="DeliveryOrderNum" MaxRange="1" MinRange="0" Name="DeliveryOrderNum" SQLDataType="1" SourceColumn="DeliveryOrderNum" />
      <Column Description="ReceivingPoint" MaxRange="1" MinRange="0" Name="ReceivingPoint" SQLDataType="1" SourceColumn="ReceivingPoint" />
      <Column Description="" MaxRange="1" MinRange="0" Name="VendorNum" SQLDataType="1" SourceColumn="VendorNum" />
      <Column Description="" MaxRange="1" MinRange="0" Name="VendorName1" SQLDataType="1" SourceColumn="VendorName1" />
      <Column Description="VehicleID" MaxRange="1" MinRange="0" Name="VehicleID" SQLDataType="1" SourceColumn="VehicleID" />
      <Column Description="ShippedFrom" MaxRange="1" MinRange="0" Name="ShippedFrom" SQLDataType="1" SourceColumn="ShippedFrom" />
    </ReceivingOrderHeader_Columns>"""
ITEM_COLUMNS_XML = """    <ReceivingOrderItems_Columns>
      <Column Description="" MaxRange="1" MinRange="0" Name="MessageID" SQLDataType="1" SourceColumn="MessageID" />
      <Column Description="" MaxRange="1" MinRange="0" Name="DeliveryOrderNum" SQLDataType="1" SourceColumn="DeliveryOrderNum" />
      <Column Description="" MaxRange="1" MinRange="0" Name="DeliveryOrderItem" SQLDataType="1" SourceColumn="DeliveryOrderItem" />
      <Column Description="" MaxRange="1" MinRange="0" Name="RcvngOrderNum" SQLDataType="1" SourceColumn="RcvngOrderNum" />
      <Column Description="" MaxRange="1" MinRange="0" Name="RcvngOrderItemNum" SQLDataType="1" SourceColumn="RcvngOrderItemNum" />
      <Column Description="" MaxRange="1" MinRange="0" Name="TotalQuantity" SQLDataType="1" SourceColumn="TotalQuantity" />
      <Column Description="" MaxRange="1" MinRange="0" Name="UOM" SQLDataType="1" SourceColumn="UOM" />
      <Column Description="" MaxRange="1" MinRange="0" Name="SAPMaterialNumber" SQLDataType="1" SourceColumn="SAPMaterialNumber" />
      <Column Description="" MaxRange="1" MinRange="0" Name="SAPMaterialDescription" SQLDataType="1" SourceColumn="SAPMaterialDescription" />
      <Column Description="" MaxRange="1" MinRange="0" Name="Plant" SQLDataType="1" SourceColumn="Plant" />
      <Column Description="" MaxRange="1" MinRange="0" Name="SAPStorageLocation" SQLDataType="1" SourceColumn="SAPStorageLocation" />
      <Column Description="" MaxRange="1" MinRange="0" Name="SAPBatchID" SQLDataType="1" SourceColumn="SAPBatchID" />
      <Column Description="" MaxRange="1" MinRange="0" Name="TransportationGroup" SQLDataType="1" SourceColumn="TransportationGroup" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ManufacturingDate" SQLDataType="1" SourceColumn="ManufacturingDate" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ShelfLifeExpiryDate" SQLDataType="1" SourceColumn="ShelfLifeExpiryDate" />
      <Column Description="" MaxRange="1" MinRange="0" Name="RequestedDeliveryDate" SQLDataType="1" SourceColumn="RequestedDeliveryDate" />
      <Column Description="" MaxRange="1" MinRange="0" Name="RequestedDeliveryDateTime" SQLDataType="1" SourceColumn="RequestedDeliveryDateTime" />
      <Column Description="" MaxRange="1" MinRange="0" Name="Inco1" SQLDataType="1" SourceColumn="Inco1" />
      <Column Description="" MaxRange="1" MinRange="0" Name="Inco2" SQLDataType="1" SourceColumn="Inco2" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ShippingCondition" SQLDataType="1" SourceColumn="ShippingCondition" />
      <Column Description="" MaxRange="1" MinRange="0" Name="FreightOrder" SQLDataType="1" SourceColumn="FreightOrder" />
      <Column Description="" MaxRange="1" MinRange="0" Name="FreightOrderItem" SQLDataType="1" SourceColumn="FreightOrderItem" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ScheduleAppointment" SQLDataType="1" SourceColumn="ScheduleAppointment" />
      <Column Description="" MaxRange="1" MinRange="0" Name="CarrierId" SQLDataType="1" SourceColumn="CarrierId" />
      <Column Description="" MaxRange="1" MinRange="0" Name="CarrierName" SQLDataType="1" SourceColumn="CarrierName" />
      <Column Description="" MaxRange="1" MinRange="0" Name="MeansOfTransport" SQLDataType="1" SourceColumn="MeansOfTransport" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ItemDeliveryDate" SQLDataType="1" SourceColumn="ItemDeliveryDate" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ModeOfTransport" SQLDataType="1" SourceColumn="ModeOfTransport" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ItemStatus" SQLDataType="1" SourceColumn="ItemStatus" />
      <Column Description="" MaxRange="1" MinRange="0" Name="GoodsReceivedQty" SQLDataType="1" SourceColumn="GoodsReceivedQty" />
      <Column Description="" MaxRange="1" MinRange="0" Name="DeliveryComplete" SQLDataType="1" SourceColumn="DeliveryComplete" />
      <Column Description="" MaxRange="1" MinRange="0" Name="ReturnItem" SQLDataType="1" SourceColumn="ReturnItem" />
    </ReceivingOrderItems_Columns>"""
TEXT_COLUMNS_XML = """    <ReceivingOrderText_Columns>
      <Column Description="MessageID" MaxRange="1" MinRange="0" Name="MessageID" SQLDataType="1" SourceColumn="MessageID" />
      <Column Description="RcvngOrderNum" MaxRange="1" MinRange="0" Name="RcvngOrderNum" SQLDataType="1" SourceColumn="RcvngOrderNum" />
      <Column Description="RcvngOrderItemNum " MaxRange="1" MinRange="0" Name="RcvngOrderItemNum " SQLDataType="1" SourceColumn="RcvngOrderItemNum " />
      <Column Description="DeliveryOrderNum" MaxRange="1" MinRange="0" Name="DeliveryOrderNum" SQLDataType="1" SourceColumn="DeliveryOrderNum" />
      <Column Description="DeliveryOrderItem" MaxRange="1" MinRange="0" Name="DeliveryOrderItem" SQLDataType="1" SourceColumn="DeliveryOrderItem" />
      <Column Description="TextID" MaxRange="1" MinRange="0" Name="TextID" SQLDataType="1" SourceColumn="TextID" />
      <Column Description="TextDescription" MaxRange="1" MinRange="0" Name="TextDescription" SQLDataType="1" SourceColumn="TextDescription" />
      <Column Description="TextValue" MaxRange="1" MinRange="0" Name="TextValue" SQLDataType="1" SourceColumn="TextValue" />
    </ReceivingOrderText_Columns>"""

HEADER_ROW_TAGS = [
	'MessageID', 'Status', 'RcvngOrderNum', 'RcvngOrderType', 'DeliveryOrderNum',
	'ReceivingPoint', 'VendorNum', 'VendorName1', 'VehicleID', 'ShippedFrom'
]

ITEM_ROW_TAGS = [
	'MessageID', 'DeliveryOrderNum', 'DeliveryOrderItem', 'RcvngOrderNum',
	'RcvngOrderItemNum', 'ActualDeliveredSalesQuantity', 'SalesUOM',
	'SAPMaterialNum', 'PurchaseOrderMaterialDescription', 'Plant',
	'StorageLocation', 'SAPBatchID', 'TransportationGroup', 'ManufacturingDate',
	'ShelfLifeExpiryDate', 'RequestedDeliveryDate', 'RequestedDeliveryDateTime',
	'Inco1', 'Inco2', 'ShippingCondition', 'FreightOrder', 'FreightOrderItem',
	'ScheduleAppointment', 'CarrierId', 'CarrierName', 'MeansOfTransport',
	'ItemDeliveryDate', 'ModeOfTransport', 'ItemStatus', 'GoodsReceivedQty',
	'ReturnItem', 'DeliveryComplete'
]

_COMP_LOCKS = {}
_COMP_LOCKS_GUARD = threading.Lock()
_BROKER_CONFIG_APPLIED = False


def getLogger():
	"""Return the named logger for the ERP MQTT integration.

	Args:
		None
	Returns:
		Logger: Ignition logger scoped to custom.erp.mqtt.
	Updated:
		2026-12-15: Initial implementation.
	"""
	return system.util.getLogger(LOGGER_NAME)


def makeResult(status, message, data=None):
	"""Build the shared result dictionary used by all helpers.

	Args:
		status (str): Short machine-readable outcome.
		message (str): Human-readable outcome.
		data (dict): Optional result payload.
	Returns:
		dict: Result with status, message, and data keys.
	Updated:
		2026-12-15: Initial implementation.
	"""
	return {'status': status, 'message': message, 'data': data or {}}


def _env(name, default=None):
	"""Read an environment variable from the Gateway process.

	Args:
		name (str): Environment variable name.
		default (str): Value returned when the variable is unset or empty.
	Returns:
		str or None: Environment value or default.
	Updated:
		2026-12-15: Initial implementation.
	"""
	value = java.lang.System.getenv(str(name))
	if value is None or str(value) == '':
		return default
	return str(value)


def _envBool(name, default=False):
	"""Read a boolean environment variable.

	Args:
		name (str): Environment variable name.
		default (bool): Fallback when unset or unparseable.
	Returns:
		bool: Parsed boolean value.
	Updated:
		2026-12-15: Initial implementation.
	"""
	value = _env(name)
	if value is None:
		return default
	return str(value).strip().lower() in ('1', 'true', 'yes', 'on')


def _envInt(name, default):
	"""Read an integer environment variable.

	Args:
		name (str): Environment variable name.
		default (int): Fallback when unset or unparseable.
	Returns:
		int: Parsed integer value.
	Updated:
		2026-12-15: Initial implementation.
	"""
	value = _env(name)
	if value is None:
		return default
	try:
		return int(value)
	except (TypeError, ValueError):
		return default


def getConfig():
	"""Resolve MQTT transport configuration from environment variables.

	Args:
		None
	Returns:
		dict: Server name, topics, QoS, TLS, broker settings, and DLQ flag.
	Updated:
		2026-12-15: Initial implementation.
	"""
	host = _env('MQTT_BROKER_HOST', 'mosquitto')
	port = _envInt('MQTT_BROKER_PORT', 1883)
	tlsEnabled = _envBool('MQTT_TLS_ENABLED', False)
	scheme = 'ssl' if tlsEnabled else 'tcp'
	return {
		'serverName': _env('MQTT_SERVER_NAME', 'Chariot SCADA'),
		'brokerHost': host,
		'brokerPort': port,
		'brokerUrl': '%s://%s:%s' % (scheme, host, port),
		'username': _env('MQTT_USERNAME'),
		'password': _env('MQTT_PASSWORD'),
		'tlsEnabled': tlsEnabled,
		'qos': _envInt('MQTT_QOS', 1),
		'topicOrders': _env('MQTT_TOPIC_ORDERS', 'training-plant/erp/receiving/orders'),
		'topicConfirmations': _env('MQTT_TOPIC_CONFIRMATIONS', 'training-plant/erp/receiving/confirmations'),
		'topicDlq': _env('MQTT_TOPIC_DLQ', 'training-plant/erp/receiving/dlq'),
		'dlqEnabled': _envBool('MQTT_DLQ_ENABLED', True),
		'retryIntervalMs': _envInt('MQTT_RETRY_INTERVAL_MS', 60000)
	}


def _redact(message, config):
	"""Remove configured secret values from an error string.

	Args:
		message (str): Original error text.
		config (dict): Configuration containing password and username values.
	Returns:
		str: Error text with secret values replaced.
	Updated:
		2026-12-15: Initial implementation.
	"""
	text = str(message)
	for key in ('password', 'username'):
		value = config.get(key)
		if value:
			text = text.replace(str(value), '***')
	return text


def applyBrokerConfiguration():
	"""Apply environment-driven broker and namespace settings to Cirrus Engine.

	Args:
		None
	Returns:
		dict: Result describing whether configuration was applied or reused.
	Updated:
		2026-12-15: Initial implementation.
	"""
	global _BROKER_CONFIG_APPLIED
	if _BROKER_CONFIG_APPLIED:
		return makeResult('ALREADY_APPLIED', 'Cirrus MQTT configuration already applied this session.')

	config = getConfig()
	serverConfig = {
		'url': config['brokerUrl'],
		'serverSet': CIRRUS_SERVER_SET,
		'clientId': 'kanoa-training-plant-erp',
		'cleanSession': False,
		'keepAlive': 30,
		'hostnameVerification': config['tlsEnabled'],
		'legacyStateHostnameVerification': config['tlsEnabled'],
		'includeSparkplugDataTypes': True,
		'enableLegacyStateMessages': False,
		'enablePrimaryHostSubscriptions': False
	}
	credentialsAvailable = bool(config['username']) and bool(config['password'])
	if credentialsAvailable:
		serverConfig['username'] = config['username']
		serverConfig['password'] = config['password']

	namespaceConfig = {
		'subscription': config['topicOrders'],
		'qoS1': True,
		'rootFolder': 'ERP/Receiving',
		'tagName': 'Orders',
		'jsonPayload': False,
		'charset': 'UTF_8',
		'writableTags': False
	}

	confirmationNamespaceConfig = {
		'subscription': config['topicConfirmations'],
		'qoS1': True,
		'rootFolder': 'ERP/Confirmations',
		'tagName': 'Confirmations',
		'jsonPayload': False,
		'charset': 'UTF_8',
		'writableTags': False
	}

	try:
		system.cirruslink.engine.updateConfig('server', config['serverName'], 'MergeOverwrite', serverConfig)
		system.cirruslink.engine.updateConfig(
			'custom-namespace', CIRRUS_NAMESPACE_NAME, 'MergeOverwrite', namespaceConfig)
		system.cirruslink.engine.updateConfig(
			'custom-namespace', CONFIRMATION_NAMESPACE_NAME, 'MergeOverwrite', confirmationNamespaceConfig)
	except (Exception, java.lang.Exception), exc:
		message = _redact(exc, config)
		getLogger().error('Cirrus configuration failed: %s' % message)
		raise RuntimeError('Unable to apply Cirrus MQTT configuration: %s' % message)

	_BROKER_CONFIG_APPLIED = True
	if not credentialsAvailable:
		getLogger().warn('MQTT credentials are unavailable from the environment; exported Cirrus credentials are retained.')
	getLogger().info('Cirrus MQTT configuration applied server=%s tls=%s qos=%s' %
		(config['serverName'], config['tlsEnabled'], config['qos']))
	return makeResult('SUCCESS', 'Cirrus MQTT configuration applied.')


def _datasetRows(dataset):
	"""Convert a Kanoa dataset or row list to dictionaries.

	Args:
		dataset: Dataset or iterable returned by a Kanoa system function.
	Returns:
		list: Rows as dictionaries.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if dataset is None:
		return []
	if isinstance(dataset, basestring):
		raise RuntimeError(str(dataset))
	if hasattr(dataset, 'rowCount'):
		if dataset.rowCount == 0:
			return []
		return system.kanoa.utilities.convertDatasetToJSON(dataset)
	if isinstance(dataset, dict):
		return [dataset]
	return list(dataset)


def _fieldValue(fieldName, dataset):
	"""Return one field from a Kanoa dataset result.

	Args:
		fieldName (str): Field to read.
		dataset: Dataset or list of dictionaries.
	Returns:
		object: Field value or None.
	Updated:
		2026-12-15: Initial implementation.
	"""
	rows = _datasetRows(dataset)
	if not rows:
		return None
	return rows[0].get(fieldName)


def _getSystemUserId():
	"""Return the SYSTEM user identifier used by Gateway integrations.

	Args:
		None
	Returns:
		int: Kanoa SYSTEM user id.
	Updated:
		2026-12-15: Initial implementation.
	"""
	userId = system.kanoa.security.getIDPUserId({'userName': 'SYSTEM'})
	try:
		userIdValue = int(userId)
	except (TypeError, ValueError):
		userIdValue = -1
	if userIdValue <= 0:
		raise RuntimeError('The Kanoa SYSTEM user could not be resolved.')
	return userIdValue


def _text(value):
	"""Normalize an XML value to a stripped string.

	Args:
		value: Raw value from a parsed row.
	Returns:
		str: Trimmed string value.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if value is None:
		return ''
	return str(value).strip()


def _xmlEscape(value):
	"""Escape text for inclusion in an XML element.

	Args:
		value: Value to escape.
	Returns:
		str: XML-safe text.
	Updated:
		2026-12-15: Initial implementation.
	"""
	text = _text(value)
	text = text.replace('&', '&amp;')
	text = text.replace('<', '&lt;')
	text = text.replace('>', '&gt;')
	text = text.replace('"', '&quot;')
	return text.replace("'", '&apos;')


def _nodeValue(node, tagName):
	"""Read one tag value from a minidom element.

	Args:
		node: minidom element to search.
		tagName (str): Tag name to read.
	Returns:
		str: Concatenated text content.
	Updated:
		2026-12-15: Initial implementation.
	"""
	elements = node.getElementsByTagName(tagName)
	if not elements:
		return ''
	parts = []
	for child in elements[0].childNodes:
		if child.nodeType in (child.TEXT_NODE, child.CDATA_SECTION_NODE):
			parts.append(child.data)
	return ''.join(parts).strip()


def _nodeValues(node, tagNames):
	"""Read a set of tag values from a minidom element.

	Args:
		node: minidom element to search.
		tagNames (list): Tag names to read.
	Returns:
		dict: Values keyed by tag name.
	Updated:
		2026-12-15: Initial implementation.
	"""
	values = {}
	for tagName in tagNames:
		values[tagName] = _nodeValue(node, tagName)
	return values


def parseReceivesched(xmlText):
	"""Parse an inbound RECEIVESCHED Rowsets document by row tag name.

	Args:
		xmlText (str): Raw UTF-8 XML payload.
	Returns:
		dict: Message type, header row, and item rows.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if xmlText is None or str(xmlText).strip() == '':
		raise ValueError('RECEIVESCHED payload is empty.')

	try:
		document = minidom.parseString(str(xmlText))
	except (Exception, java.lang.Exception), exc:
		raise ValueError('Malformed RECEIVESCHED XML: %s' % exc)

	messageTypeNodes = document.getElementsByTagName('MessageType')
	messageType = _text(_nodeValue(document, 'MessageType')) if messageTypeNodes else ''
	headerNodes = document.getElementsByTagName('ReceivingOrderHeader_Row')
	itemNodes = document.getElementsByTagName('ReceivingOrderItems_Row')

	if not headerNodes:
		raise ValueError('RECEIVESCHED has no ReceivingOrderHeader_Row.')
	if not itemNodes:
		raise ValueError('RECEIVESCHED has no ReceivingOrderItems_Row.')

	header = _nodeValues(headerNodes[0], HEADER_ROW_TAGS)
	header['MessageType'] = messageType
	itemRows = [_nodeValues(node, ITEM_ROW_TAGS) for node in itemNodes]
	return {'messageType': messageType, 'header': header, 'itemRows': itemRows}


def _parseDueDate(value):
	"""Parse an ISO due date from the inbound item row.

	Args:
		value (str): ISO date or date/time text.
	Returns:
		DateTime: Parsed Kanoa/Ignition date.
	Updated:
		2026-12-15: Initial implementation.
	"""
	try:
		parsed = system.date.parse(value)
		if parsed is not None:
			return parsed
	except:
		pass

	patterns = ["yyyy-MM-dd'T'HH:mm:ss.SSS", "yyyy-MM-dd'T'HH:mm:ss", 'yyyy-MM-dd', 'yyyyMMdd']
	for pattern in patterns:
		try:
			parsed = system.date.parse(value, pattern)
			if parsed is not None:
				return parsed
		except:
			pass
	raise ValueError('RequestedDeliveryDateTime is not a supported ISO date: %s' % value)


def validateReceivesched(header, itemRows):
	"""Validate a parsed RECEIVESCHED and select the first item row.

	Args:
		header (dict): Parsed header row.
		itemRows (list): Parsed item rows.
	Returns:
		dict: Normalized values for MES upsert and metadata.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if header is None or not itemRows:
		raise ValueError('RECEIVESCHED requires a header row and at least one item row.')

	if len(itemRows) > 1:
		getLogger().warn('RECEIVESCHED contains %s item rows; only the first row is processed.' % len(itemRows))

	messageType = _text(header.get('MessageType'))
	if messageType and messageType != 'RECEIVESCHED':
		raise ValueError('Unsupported MessageType %s; expected RECEIVESCHED.' % messageType)

	status = _text(header.get('Status'))
	if status != 'CRT':
		raise ValueError('Unsupported header Status %s; only CRT is accepted.' % (status or '<empty>'))

	item = itemRows[0]
	orderNumber = _text(header.get('RcvngOrderNum')) or _text(item.get('RcvngOrderNum'))
	if not orderNumber:
		raise ValueError('RcvngOrderNum is required.')

	required = ('SAPMaterialNum', 'PurchaseOrderMaterialDescription', 'SalesUOM',
		'RequestedDeliveryDateTime', 'RcvngOrderItemNum', 'DeliveryOrderItem')
	for key in required:
		if not _text(item.get(key)):
			raise ValueError('%s is required on the first item row.' % key)

	try:
		quantity = float(_text(item.get('ActualDeliveredSalesQuantity')))
	except (TypeError, ValueError):
		raise ValueError('ActualDeliveredSalesQuantity must be numeric.')
	if quantity <= 0:
		raise ValueError('ActualDeliveredSalesQuantity must be greater than zero.')

	return {
		'workOrderName': orderNumber,
		'messageId': _text(header.get('MessageID')) or _text(item.get('MessageID')),
		'status': status,
		'itemName': _text(item.get('SAPMaterialNum')),
		'itemDescription': _text(item.get('PurchaseOrderMaterialDescription')),
		'reqdQty': quantity,
		'itemUnitName': _text(item.get('SalesUOM')),
		'dueDate': _parseDueDate(_text(item.get('RequestedDeliveryDateTime'))),
		'rcvngOrderItemNum': _text(item.get('RcvngOrderItemNum')),
		'deliveryOrderItem': _text(item.get('DeliveryOrderItem')),
		'deliveryOrderNum': _text(item.get('DeliveryOrderNum')),
		'rowCount': len(itemRows),
		'processedRowCount': 1
	}


def resolveOrderLookups(validated):
	"""Resolve or create the Kanoa lookups required by an ERP order.

	Args:
		validated (dict): Validated inbound values.
	Returns:
		dict: Item, unit, source, mode, and status identifiers.
	Updated:
		2026-12-15: Initial implementation.
	"""
	userId = _getSystemUserId()

	itemId = _fieldValue('itemId', system.kanoa.item.getItems({'itemName': validated['itemName']}))
	if itemId is None:
		itemId = system.kanoa.item.addItem({
			'itemName': validated['itemName'],
			'itemDescription': validated['itemDescription'],
			'itemClassId': None,
			'itemColor': None,
			'enabled': True
		}, userId)
	if itemId is None:
		raise RuntimeError('Kanoa item %s could not be resolved or created.' % validated['itemName'])

	itemUnitId = _fieldValue('itemUnitId', system.kanoa.item.getItemUnits(
		{'itemUnitName': validated['itemUnitName']}))
	if itemUnitId is None:
		itemUnitId, message = system.kanoa.item.addItemUnit({
			'itemUnitName': validated['itemUnitName'], 'enabled': True}, userId)
		if message or itemUnitId is None:
			raise RuntimeError('Kanoa item unit %s could not be created: %s' %
				(validated['itemUnitName'], message or 'no id returned'))

	workOrderSourceId = _fieldValue('workOrderSourceId', system.kanoa.order.getProductionOrderSource(
		{'workOrderSourceName': 'ERP_MQTT'}))
	if workOrderSourceId is None:
		workOrderSourceId, message = system.kanoa.order.addProductionOrderSource({
			'workOrderSourceName': 'ERP_MQTT', 'enabled': True}, userId)
		if message or workOrderSourceId is None:
			raise RuntimeError('ERP_MQTT order source could not be created: %s' %
				(message or 'no id returned'))

	modeId = _fieldValue('modeId', system.kanoa.asset.getModes({'modeName': 'Production'}))
	if modeId is None:
		raise RuntimeError('The Production mode is missing in Kanoa.')

	workOrderStatusId = _fieldValue('workOrderStatusId', system.kanoa.order.getProductionOrderStates(
		{'workOrderStatusName': 'Scheduled'}))
	if workOrderStatusId is None:
		raise RuntimeError('The Scheduled production order status is missing in Kanoa.')

	return {
		'userId': userId,
		'itemId': itemId,
		'itemUnitId': itemUnitId,
		'workOrderSourceId': workOrderSourceId,
		'modeId': modeId,
		'workOrderStatusId': workOrderStatusId
	}


def _orderFieldsChanged(existing, orderInfo):
	"""Compare ERP-controlled fields to avoid no-op updates on duplicates.

	Args:
		existing (dict): Existing Kanoa production order row.
		orderInfo (dict): Values derived from the inbound message.
	Returns:
		bool: True when a controlled field differs from the stored order.
	Updated:
		2026-12-15: Initial implementation.
	"""
	for fieldName in ('itemId', 'itemUnitId', 'workOrderSourceId', 'modeId', 'workOrderTitle'):
		if str(existing.get(fieldName)) != str(orderInfo.get(fieldName)):
			return True
	try:
		if abs(float(existing.get('reqdQty')) - float(orderInfo.get('reqdQty'))) > 0.000001:
			return True
	except (TypeError, ValueError):
		return True
	return False


def upsertReceivingOrder(validated):
	"""Create or update the Kanoa production order for an ERP receiving order.

	Args:
		validated (dict): Validated inbound values.
	Returns:
		dict: Result containing workOrderId and created/updated flags.
	Updated:
		2026-12-15: Initial implementation.
	"""
	lookups = resolveOrderLookups(validated)
	existingRows = _datasetRows(system.kanoa.order.getProductionOrders(
		{'workOrderName': validated['workOrderName']}))
	existing = existingRows[0] if existingRows else None

	orderInfo = {
		'workOrderName': validated['workOrderName'],
		'modeId': lookups['modeId'],
		'itemId': lookups['itemId'],
		'itemUnitId': lookups['itemUnitId'],
		'assetId': None,
		'workOrderSourceId': lookups['workOrderSourceId'],
		'reqdQty': validated['reqdQty'],
		'dueDate': validated['dueDate'],
		'workOrderStatusId': lookups['workOrderStatusId'],
		'note': None,
		'workOrderTitle': validated['itemDescription']
	}

	if existing and existing.get('workOrderId') is not None:
		workOrderId = existing['workOrderId']
		if not _orderFieldsChanged(existing, orderInfo):
			getLogger().info('Inbound duplicate recognized workOrderName=%s workOrderId=%s' %
				(validated['workOrderName'], workOrderId))
			return makeResult('SUCCESS', 'ERP receiving order already exists.', {
				'workOrderId': workOrderId,
				'workOrderName': validated['workOrderName'],
				'created': False,
				'updated': False,
				'duplicate': True
			})
		orderInfo['workOrderId'] = workOrderId
		orderInfo['workOrderStatusId'] = existing.get('workOrderStatusId') or lookups['workOrderStatusId']
		orderInfo['assetId'] = existing.get('assetId')
		system.kanoa.order.updateProductionOrder(orderInfo, lookups['userId'])
		created = False
	else:
		workOrderId = system.kanoa.order.addProductionOrder(orderInfo, lookups['userId'])
		created = True

	if workOrderId is None:
		raise RuntimeError('Kanoa did not return a workOrderId for %s.' % validated['workOrderName'])

	return makeResult('SUCCESS', 'ERP receiving order saved.', {
		'workOrderId': workOrderId,
		'workOrderName': validated['workOrderName'],
		'created': created,
		'updated': not created,
		'duplicate': False
	})


def _getMetaData(workOrderId, metaDataName):
	"""Return one production order metadata row.

	Args:
		workOrderId (int): Kanoa production order id.
		metaDataName (str): Metadata name to read.
	Returns:
		dict or None: Existing metadata row, if present.
	Updated:
		2026-12-15: Initial implementation.
	"""
	rows = _datasetRows(system.kanoa.order.getProductionOrderMetaData({
		'workOrderId': workOrderId, 'metaDataName': metaDataName}))
	rows = [row for row in rows if row.get('metaDataName') == metaDataName]
	return rows[0] if rows else None


def _setMetaData(workOrderId, metaDataName, metaDataValue):
	"""Insert or update one production order metadata value.

	Args:
		workOrderId (int): Kanoa production order id.
		metaDataName (str): Metadata name to write.
		metaDataValue (str): Metadata value to write.
	Returns:
		dict: Result with the metadata id.
	Updated:
		2026-12-15: Initial implementation.
	"""
	userId = _getSystemUserId()
	existing = _getMetaData(workOrderId, metaDataName)
	metaInfo = {
		'workOrderId': workOrderId,
		'metaDataName': metaDataName,
		'metaDataValue': str(metaDataValue)
	}
	if existing and existing.get('workOrderMetaDataId') is not None:
		metaInfo['workOrderMetaDataId'] = existing['workOrderMetaDataId']
		system.kanoa.order.updateProductionOrderMetaData(metaInfo, userId)
		metaDataId = existing['workOrderMetaDataId']
	else:
		metaDataId = system.kanoa.order.addProductionOrderMetaData(metaInfo, userId)
	return makeResult('SUCCESS', 'Order metadata saved.', {
		'workOrderMetaDataId': metaDataId, 'metaDataName': metaDataName})


def _deleteMetaData(metaDataRow):
	"""Delete a production order metadata row.

	Args:
		metaDataRow (dict): Existing metadata row.
	Returns:
		dict: Result describing the deletion.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if not metaDataRow or metaDataRow.get('workOrderMetaDataId') is None:
		return makeResult('NO_OP', 'No metadata row to delete.')
	system.kanoa.order.deleteProductionOrderMetaData(
		metaDataRow['workOrderMetaDataId'], _getSystemUserId())
	return makeResult('SUCCESS', 'Order metadata deleted.')


def storeInboundLineMetadata(workOrderId, validated):
	"""Persist the inbound ERP line identifiers on the order.

	Args:
		workOrderId (int): Kanoa production order id.
		validated (dict): Validated inbound values.
	Returns:
		dict: Result with the stored metadata names.
	Updated:
		2026-12-15: Initial implementation.
	"""
	values = {
		'mqttRcvngOrderItemNum': validated['rcvngOrderItemNum'],
		'mqttDeliveryOrderItem': validated['deliveryOrderItem'],
		'mqttDeliveryOrderNum': validated['deliveryOrderNum']
	}
	for name, value in values.items():
		_setMetaData(workOrderId, name, value)
	return makeResult('SUCCESS', 'Inbound line metadata stored.', {
		'workOrderId': workOrderId, 'metadata': values})


def _assertBrokerReachable(config):
	"""Verify the configured broker accepts TCP connections before publishing.

	Args:
		config (dict): Configuration containing brokerHost and brokerPort.
	Returns:
		None
	Raises:
		RuntimeError: When the broker cannot be reached within the timeout.
	Updated:
		2026-12-15: Initial implementation.
	"""
	socket = java.net.Socket()
	try:
		address = java.net.InetSocketAddress(str(config['brokerHost']), int(config['brokerPort']))
		socket.connect(address, 3000)
	except (Exception, java.lang.Exception):
		raise RuntimeError('MQTT broker %s:%s is unreachable.' % (config['brokerHost'], config['brokerPort']))
	finally:
		try:
			socket.close()
		except:
			pass


def publishToTopic(serverName, topic, payloadText, qos=1, retained=False):
	"""Publish UTF-8 XML text through Cirrus MQTT Engine.

	Args:
		serverName (str): Exported Cirrus MQTT server name.
		topic (str): Destination topic.
		payloadText (str): XML payload.
		qos (int): MQTT quality of service.
		retained (bool): MQTT retained flag.
	Returns:
		dict: Result with topic and qos.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if payloadText is None:
		raise ValueError('MQTT payload cannot be None.')
	_assertBrokerReachable(getConfig())
	payload = str(payloadText).encode('utf-8')
	system.cirruslink.engine.publish(str(serverName), str(topic), payload, int(qos), bool(retained))
	return makeResult('SUCCESS', 'MQTT message published.', {
		'serverName': serverName, 'topic': topic, 'qos': int(qos)})


def _extractOrderNumber(payload):
	"""Extract RcvngOrderNum from a raw XML payload for logging.

	Args:
		payload (str): Raw XML text.
	Returns:
		str or None: Parsed order number when available.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if payload is None:
		return None
	match = re.search(r'<RcvngOrderNum>\s*([^<]+?)\s*</RcvngOrderNum>', str(payload))
	return match.group(1) if match else None


def publishToDlq(rawPayload, errorReason):
	"""Publish a rejected inbound message to the configured DLQ.

	Args:
		rawPayload (str): Original inbound payload.
		errorReason (str): Actionable failure reason without secrets.
	Returns:
		dict: Result with topic and order number when parseable.
	Updated:
		2026-12-15: Initial implementation.
	"""
	config = getConfig()
	orderNumber = _extractOrderNumber(rawPayload)
	if not config['dlqEnabled']:
		getLogger().warn('DLQ disabled; rejected message not published workOrderName=%s topic=%s reason=%s' %
			(orderNumber or 'unknown', config['topicOrders'], errorReason))
		return makeResult('DISABLED', 'DLQ is disabled.', {'workOrderName': orderNumber})

	dlqPayload = system.util.jsonEncode({
		'errorReason': str(errorReason),
		'orderNumber': orderNumber,
		'rawPayload': str(rawPayload)
	})
	publishToTopic(config['serverName'], config['topicDlq'], dlqPayload, config['qos'], False)
	getLogger().error('Rejected inbound message published to DLQ workOrderName=%s topic=%s reason=%s' %
		(orderNumber or 'unknown', config['topicDlq'], errorReason))
	return makeResult('SUCCESS', 'Rejected message published to DLQ.', {
		'workOrderName': orderNumber, 'topic': config['topicDlq']})


def handleInboundOrder(payload, topic=None):
	"""Parse, validate, and upsert one inbound RECEIVESCHED message.

	Args:
		payload (str): Raw XML payload.
		topic (str): Source topic for diagnostics.
	Returns:
		dict: Explicit success or error result.
	Updated:
		2026-12-15: Initial implementation.
	"""
	config = getConfig()
	sourceTopic = topic or config['topicOrders']
	orderNumber = None
	try:
		parsed = parseReceivesched(payload)
		orderNumber = parsed['header'].get('RcvngOrderNum') or _extractOrderNumber(payload)
		getLogger().info('Inbound start workOrderName=%s topic=%s itemRows=%s' %
			(orderNumber or 'unknown', sourceTopic, len(parsed['itemRows'])))

		validated = validateReceivesched(parsed['header'], parsed['itemRows'])
		orderResult = upsertReceivingOrder(validated)
		if orderResult['status'] != 'SUCCESS':
			raise RuntimeError(orderResult['message'])

		workOrderId = orderResult['data']['workOrderId']
		storeInboundLineMetadata(workOrderId, validated)
		result = makeResult('SUCCESS', 'ERP receiving order ingested.', {
			'workOrderId': workOrderId,
			'workOrderName': validated['workOrderName'],
			'created': orderResult['data']['created'],
			'duplicate': orderResult['data'].get('duplicate', False),
			'itemRows': validated['rowCount'],
			'processedRows': validated['processedRowCount']
		})
		getLogger().info('Inbound outcome workOrderName=%s workOrderId=%s created=%s duplicate=%s status=%s' %
			(validated['workOrderName'], workOrderId, result['data']['created'],
				result['data']['duplicate'], result['status']))
		return result
	except (Exception, java.lang.Exception), exc:
		reason = _redact(exc, config)
		getLogger().error('Inbound failed topic=%s workOrderName=%s: %s' %
			(sourceTopic, orderNumber or 'unknown', reason))
		try:
			dlqResult = publishToDlq(payload, reason)
		except (Exception, java.lang.Exception), dlqExc:
			getLogger().error('DLQ publish failed topic=%s workOrderName=%s: %s' %
				(sourceTopic, orderNumber or 'unknown', str(dlqExc)))
			dlqResult = makeResult('ERROR', str(dlqExc))
		return makeResult('ERROR', reason, {
			'workOrderName': orderNumber, 'topic': sourceTopic,
			'dlqStatus': dlqResult['status']})


def pollInboundOrders():
	"""Poll the raw Cirrus orders tag and dispatch new payloads to the handler.

	Args:
		None
	Returns:
		dict: Result describing dispatch or no-change outcome.
	Updated:
		2026-12-15: Initial implementation.
	"""
	applyBrokerConfiguration()
	values = system.tag.readBlocking([INBOUND_TAG_PATH, LOCAL_PAYLOAD_TAG_PATH])
	rawPayload = values[0].value
	lastPayload = values[1].value
	if rawPayload is None or str(rawPayload).strip() == '':
		return makeResult('NO_MESSAGE', 'No inbound order payload is available.', {'processed': False})
	if lastPayload is not None and str(rawPayload) == str(lastPayload):
		return makeResult('NO_CHANGE', 'Inbound payload has already been dispatched.', {'processed': False})

	system.tag.writeBlocking([LOCAL_PAYLOAD_TAG_PATH], [rawPayload])
	getLogger().info('Inbound payload dispatched from %s' % INBOUND_TAG_PATH)
	return makeResult('DISPATCHED', 'Inbound payload dispatched to the tag-change handler.', {
		'processed': True, 'workOrderName': _extractOrderNumber(rawPayload)})


def _getOrder(workOrderId):
	"""Load a canonical Kanoa production order row.

	Args:
		workOrderId (int): Kanoa production order id.
	Returns:
		dict or None: Order row when found.
	Updated:
		2026-12-15: Initial implementation.
	"""
	try:
		workOrderId = int(workOrderId)
	except (TypeError, ValueError):
		return None
	rows = _datasetRows(system.kanoa.order.getProductionOrders({'workOrderId': workOrderId}))
	return rows[0] if rows else None


def _orderLock(workOrderId):
	"""Return the per-order lock used to serialize confirmation publishing.

	Args:
		workOrderId (int): Kanoa production order id.
	Returns:
		Lock: Process-wide lock for the order.
	Updated:
		2026-12-15: Initial implementation.
	"""
	key = str(workOrderId)
	_COMP_LOCKS_GUARD.acquire()
	try:
		lock = _COMP_LOCKS.get(key)
		if lock is None:
			lock = threading.RLock()
			_COMP_LOCKS[key] = lock
		return lock
	finally:
		_COMP_LOCKS_GUARD.release()


def _itemIdentity(itemId, order):
	"""Resolve the ERP material identifiers from a Kanoa item.

	Args:
		itemId (int): Kanoa item id, or None to use the order item.
		order (dict): Canonical order row.
	Returns:
		dict: Material number and description.
	Updated:
		2026-12-15: Initial implementation.
	"""
	resolvedId = itemId or order.get('itemId')
	if resolvedId is None:
		return {'itemName': order.get('itemName') or '', 'itemDescription': order.get('itemDescription') or ''}
	rows = _datasetRows(system.kanoa.item.getItems({'itemId': resolvedId}))
	if not rows:
		raise RuntimeError('Kanoa item %s could not be resolved for confirmation.' % resolvedId)
	return {
		'itemName': rows[0].get('itemName') or '',
		'itemDescription': rows[0].get('itemDescription') or ''
	}


def _unitName(unitId, order):
	"""Resolve the Kanoa unit name for a confirmation row.

	Args:
		unitId (int): Kanoa item unit id, or None to use the order unit.
		order (dict): Canonical order row.
	Returns:
		str: Item unit name.
	Updated:
		2026-12-15: Initial implementation.
	"""
	resolvedId = unitId or order.get('itemUnitId')
	if resolvedId is None:
		return order.get('itemUnitName') or ''
	rows = _datasetRows(system.kanoa.item.getItemUnits({'itemUnitId': resolvedId}))
	if not rows:
		raise RuntimeError('Kanoa item unit %s could not be resolved for confirmation.' % resolvedId)
	return rows[0].get('itemUnitName') or ''


def collectReceivedLots(workOrderId):
	"""Enumerate received output lots and their own quantities.

	Args:
		workOrderId (int): Kanoa production order id.
	Returns:
		list: One dictionary per received lot with non-cumulative quantity.
	Updated:
		2026-12-15: Initial implementation.
	"""
	order = _getOrder(workOrderId)
	if not order:
		raise RuntimeError('Order %s no longer exists.' % workOrderId)

	lots = []
	seenLots = set()
	events = _datasetRows(system.kanoa.lot.getLotEvents({
		'workOrderId': workOrderId,
		'lotOperationName': 'Receive',
		'itemSourceName': 'output'
	}))
	for event in events:
		lotId = event.get('lotId')
		if lotId is None or lotId in seenLots:
			continue
		seenLots.add(lotId)

		quantity = 0.0
		activity = _datasetRows(system.kanoa.lot.getLotActivity({'lotId': lotId, 'hasQty': True}))
		for row in activity:
			try:
				rowQty = float(row.get('lotEventQty'))
			except (TypeError, ValueError):
				continue
			if rowQty > 0:
				quantity += rowQty
		if quantity <= 0:
			getLogger().warn('Received lot has no positive quantity; it is omitted workOrderId=%s lotId=%s' %
				(workOrderId, lotId))
			continue

		identity = _itemIdentity(event.get('itemId'), order)
		lot = {
			'lotId': int(lotId),
			'lotName': event.get('lotName') or '',
			'quantity': quantity,
			'itemName': identity['itemName'],
			'itemDescription': identity['itemDescription'],
			'itemUnitName': _unitName(event.get('itemUnitId'), order)
		}
		lots.append(lot)

	if not lots:
		raise RuntimeError('Order %s has no received lots with positive quantity to confirm.' % workOrderId)
	return lots


def _rowXml(tagValues):
	"""Serialize one Rowsets row using template row tag names.

	Args:
		tagValues (dict): Values keyed by row tag name.
	Returns:
		str: XML row element text.
	Updated:
		2026-12-15: Initial implementation.
	"""
	lines = []
	for tagName in ITEM_ROW_TAGS:
		lines.append('        <%s>%s</%s>' % (tagName, _xmlEscape(tagValues.get(tagName, '')), tagName))
	return '\n'.join(lines)


def buildReceiveconf(headerValues, itemRows, status='COMP'):
	"""Build a RECEIVECONF XML document with preserved metadata blocks.

	Args:
		headerValues (dict): Message id, order number, and status values.
		itemRows (list): Confirmation rows, one per received lot. May be empty
			only for the header-only STRT status.
		status (str): Header status emitted in the header row ('COMP' or 'STRT').
	Returns:
		str: UTF-8 XML payload text.
	Updated:
		2026-12-15: Initial implementation.
		2026-12-17: Optional status parameter and header-only (zero-row) items
			section for STRT (feature 013). Default COMP output is unchanged.
	"""
	if not itemRows and status != 'STRT':
		raise ValueError('RECEIVECONF requires at least one item row.')

	messageId = _xmlEscape(headerValues.get('MessageID'))
	parts = [
		'<?xml version="1.0" encoding="utf-8"?>',
		'<Rowsets>',
		'  <Header>',
		'    <MessageID>%s</MessageID>' % messageId,
		'    <MessageType>RECEIVECONF</MessageType>',
		'  </Header>',
		'  <ReceivingOrderHeader>',
		HEADER_COLUMNS_XML,
		'    <ReceivingOrderHeader_Row>',
		'      <MessageID>%s</MessageID>' % messageId,
		'      <Status>%s</Status>' % _xmlEscape(status),
		'      <RcvngOrderNum>%s</RcvngOrderNum>' % _xmlEscape(headerValues.get('RcvngOrderNum')),
		'      <RcvngOrderType>%s</RcvngOrderType>' % _xmlEscape(headerValues.get('RcvngOrderType', 'PO')),
		'      <DeliveryOrderNum>%s</DeliveryOrderNum>' % _xmlEscape(headerValues.get('DeliveryOrderNum', '')),
		'      <ReceivingPoint />',
		'      <VendorNum />',
		'      <VendorName1 />',
		'      <VehicleID />',
		'      <ShippedFrom />',
		'    </ReceivingOrderHeader_Row>',
		'    <Table>ReceivingOrderHeader</Table>',
		'  </ReceivingOrderHeader>',
		'  <ReceivingOrderItems>',
		ITEM_COLUMNS_XML
	]
	if itemRows:
		parts.extend([
			'    <ReceivingOrderItems_Row>',
			_rowXml(itemRows[0]),
			'    </ReceivingOrderItems_Row>'
		])
		for row in itemRows[1:]:
			parts.extend([
				'    <ReceivingOrderItems_Row>',
				_rowXml(row),
				'    </ReceivingOrderItems_Row>'
			])
	parts.extend([
		'    <Table>ReceivingOrderItems</Table>',
		'  </ReceivingOrderItems>',
		'  <ReceivingOrderText>',
		TEXT_COLUMNS_XML,
		'    <Table>ReceivingOrderText</Table>',
		'  </ReceivingOrderText>',
		'</Rowsets>'
	])
	payload = '\n'.join(parts)
	minidom.parseString(payload)
	return payload


def buildCompPayload(order, lots, metadata, messageId=None):
	"""Assemble the COMP confirmation rows for one closed order.

	Args:
		order (dict): Canonical Kanoa order row.
		lots (list): Received lot dictionaries from collectReceivedLots.
		metadata (dict): Inbound line metadata for the order.
		messageId (str): Optional stable MessageID (also stored in the
			pending marker so loopback verification can find this payload).
	Returns:
		str: RECEIVECONF XML payload text.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if not lots:
		raise ValueError('COMP requires at least one received lot.')
	if not messageId:
		messageId = str(java.util.UUID.randomUUID().toString())
	header = {
		'MessageID': messageId,
		'RcvngOrderNum': order.get('workOrderName') or '',
		'RcvngOrderType': 'PO',
		'DeliveryOrderNum': metadata.get('mqttDeliveryOrderNum', '')
	}
	rows = []
	for lot in lots:
		values = dict.fromkeys(ITEM_ROW_TAGS, '')
		values.update({
			'MessageID': messageId,
			'DeliveryOrderNum': metadata.get('mqttDeliveryOrderNum', ''),
			'DeliveryOrderItem': metadata.get('mqttDeliveryOrderItem', ''),
			'RcvngOrderNum': order.get('workOrderName') or '',
			'RcvngOrderItemNum': metadata.get('mqttRcvngOrderItemNum', ''),
			'ActualDeliveredSalesQuantity': '',
			'SalesUOM': lot['itemUnitName'],
			'SAPMaterialNum': lot['itemName'],
			'PurchaseOrderMaterialDescription': lot['itemDescription'],
			'GoodsReceivedQty': lot['quantity'],
			'DeliveryComplete': '1'
		})
		rows.append(values)
	return buildReceiveconf(header, rows)


def buildStrtPayload(order, metadata, messageId=None):
	"""Assemble the header-only STRT confirmation for one started order.

	Args:
		order (dict): Canonical Kanoa order row.
		metadata (dict): Inbound line metadata for the order (delivery order
			number echoed in the header when present).
		messageId (str): Optional stable MessageID (also stored in the
			pending marker so loopback verification can find this payload).
	Returns:
		str: RECEIVECONF XML payload text with Status STRT and zero item rows.
	Updated:
		2026-12-17: Initial implementation (feature 013).
	"""
	if not messageId:
		messageId = str(java.util.UUID.randomUUID().toString())
	header = {
		'MessageID': messageId,
		'RcvngOrderNum': order.get('workOrderName') or '',
		'RcvngOrderType': 'PO',
		'DeliveryOrderNum': metadata.get('mqttDeliveryOrderNum', '')
	}
	return buildReceiveconf(header, [], 'STRT')


def _orderMetadataValues(workOrderId):
	"""Load all metadata names and values for an order as a dictionary.

	Args:
		workOrderId (int): Kanoa production order id.
	Returns:
		dict: Metadata values keyed by metaDataName.
	Updated:
		2026-12-15: Initial implementation.
	"""
	rows = _datasetRows(system.kanoa.order.getProductionOrderMetaData({'workOrderId': workOrderId}))
	values = {}
	for row in rows:
		name = row.get('metaDataName')
		if name:
			values[name] = row.get('metaDataValue')
	return values


def _loopbackTagPath(config):
	"""Return the Cirrus tag path carrying looped-back confirmation payloads.

	Args:
		config (dict): Configuration containing topicConfirmations.
	Returns:
		str: Tag path under the MQTT Engine provider for confirmations.
	Updated:
		2026-12-15: Initial implementation.
	"""
	return '[MQTT Engine]ERP/Confirmations/%s/Confirmations' % config['topicConfirmations']


def _pendingMessageId(markerValue):
	"""Extract the MessageID stored at the start of a pending marker value.

	Args:
		markerValue (str): Pending marker of the form messageId|epochMillis.
	Returns:
		str or None: MessageID token when present.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if not markerValue:
		return None
	token = str(markerValue).split('|')[0].strip()
	return token or None


def _pendingAgeSeconds(markerValue):
	"""Return the age of a pending marker in seconds.

	Args:
		markerValue (str): Pending marker of the form messageId|epochMillis.
	Returns:
		int: Age in seconds, or a large value for legacy/unparseable markers.
	Updated:
		2026-12-15: Initial implementation.
	"""
	parts = str(markerValue or '').split('|')
	if len(parts) < 2:
		return 999999
	try:
		createdMs = long(parts[1].strip())
	except:
		return 999999
	ageMs = long(system.date.now().getTime()) - createdMs
	if ageMs < 0:
		return 0
	return int(ageMs / 1000)


def _waitForLoopback(messageId, timeoutSecs):
	"""Poll the confirmations loopback tag until the MessageID appears.

	Args:
		messageId (str): COMP MessageID to look for in the looped-back payload.
		timeoutSecs (int): Maximum seconds to wait.
	Returns:
		bool: True when a looped-back payload containing the MessageID is seen.
	Updated:
		2026-12-15: Initial implementation.
	"""
	if not messageId:
		return False
	tagPath = _loopbackTagPath(getConfig())
	deadlineMs = long(system.date.now().getTime()) + int(timeoutSecs) * 1000
	while long(system.date.now().getTime()) < deadlineMs:
		try:
			values = system.tag.readBlocking([tagPath])
			value = values[0].value if values else None
		except (Exception, java.lang.Exception):
			value = None
		if value is not None and messageId in str(value):
			return True
		time.sleep(2)
	return False


def publishCompletionOnce(workOrderId):
	"""Publish one COMP confirmation for a closed ERP order.

	Args:
		workOrderId (int): Kanoa production order id.
	Returns:
		dict: Explicit publish, skip, or error result.
	Updated:
		2026-12-15: Initial implementation.
	"""
	lock = _orderLock(workOrderId)
	lock.acquire()
	try:
		order = _getOrder(workOrderId)
		if not order:
			return makeResult('NOT_ELIGIBLE', 'Order no longer exists.', {'workOrderId': workOrderId})

		sourceName = order.get('workOrderSourceName')
		if sourceName and sourceName != 'ERP_MQTT':
			return makeResult('NOT_ELIGIBLE', 'Order source %s is not ERP_MQTT.' % sourceName,
				{'workOrderId': workOrderId})
		statusName = order.get('workOrderStatusName')
		if statusName and statusName != 'Closed':
			return makeResult('NOT_ELIGIBLE', 'Order status %s is not Closed.' % statusName,
				{'workOrderId': workOrderId})

		orderNumber = order.get('workOrderName') or 'unknown'
		sentRow = _getMetaData(workOrderId, COMP_SENT_META)
		if sentRow is not None:
			return makeResult('ALREADY_SENT', 'COMP already published for this order.', {
				'workOrderId': workOrderId, 'workOrderName': orderNumber})

		pendingRow = _getMetaData(workOrderId, COMP_PENDING_META)
		messageId = None
		if pendingRow is not None:
			pendingValue = pendingRow.get('metaDataValue')
			messageId = _pendingMessageId(pendingValue)
			if messageId and _waitForLoopback(messageId, 10):
				_setMetaData(workOrderId, COMP_SENT_META, pendingValue)
				getLogger().warn('Pending COMP verified via loopback; marked sent workOrderId=%s workOrderName=%s' %
					(workOrderId, orderNumber))
				return makeResult('ALREADY_SENT', 'COMP already published for this order (verified via loopback).', {
					'workOrderId': workOrderId, 'workOrderName': orderNumber})
			if _pendingAgeSeconds(pendingValue) < 120:
				return makeResult('ERROR', 'COMP publish unconfirmed; awaiting loopback verification.', {
					'workOrderId': workOrderId, 'workOrderName': orderNumber})
			getLogger().warn('Pending COMP unconfirmed after grace period; republishing workOrderId=%s workOrderName=%s' %
				(workOrderId, orderNumber))

		metadata = _orderMetadataValues(workOrderId)
		lots = collectReceivedLots(workOrderId)
		if not messageId:
			messageId = str(java.util.UUID.randomUUID().toString())
		payload = buildCompPayload(order, lots, metadata, messageId)
		lotIds = [lot['lotId'] for lot in lots]
		getLogger().info('COMP start workOrderId=%s workOrderName=%s lots=%s' %
			(workOrderId, orderNumber, lotIds))

		marker = '%s|%s' % (messageId, str(long(system.date.now().getTime())))
		_setMetaData(workOrderId, COMP_PENDING_META, marker)
		config = getConfig()
		try:
			publishToTopic(config['serverName'], config['topicConfirmations'], payload, config['qos'], False)
		except:
			_deleteMetaData(pendingRow)
			_deleteMetaData(_getMetaData(workOrderId, COMP_PENDING_META))
			raise

		if not _waitForLoopback(messageId, 15):
			getLogger().error('COMP publish unconfirmed via loopback workOrderId=%s workOrderName=%s; sent marker not set' %
				(workOrderId, orderNumber))
			return makeResult('ERROR', 'COMP publish unconfirmed via loopback.', {
				'workOrderId': workOrderId, 'workOrderName': orderNumber})

		markerResult = _setMetaData(workOrderId, COMP_SENT_META, marker)
		result = makeResult('SUCCESS', 'COMP published.', {
			'workOrderId': workOrderId, 'workOrderName': orderNumber,
			'lotIds': lotIds, 'topic': config['topicConfirmations'],
			'markerStatus': markerResult['status']})
		getLogger().info('COMP outcome workOrderId=%s workOrderName=%s lots=%s status=%s' %
			(workOrderId, orderNumber, lotIds, result['status']))
		return result
	except (Exception, java.lang.Exception), exc:
		reason = _redact(exc, getConfig())
		getLogger().error('COMP failed workOrderId=%s: %s' % (workOrderId, reason))
		return makeResult('ERROR', reason, {'workOrderId': workOrderId})
	finally:
		lock.release()


def publishStartOnce(workOrderId):
	"""Publish one header-only STRT confirmation for a started ERP order.

	Mirrors publishCompletionOnce (per-order lock, pending/sent metadata
	markers, source gate, loopback verification, grace period) with one
	deliberate difference: the pending marker is kept when publishing raises,
	because it is the durable record that the order was started and the key
	the retry scan searches by.

	Args:
		workOrderId (int): Kanoa production order id.
	Returns:
		dict: Explicit publish, skip, or error result.
	Updated:
		2026-12-17: Initial implementation (feature 013).
	"""
	lock = _orderLock(workOrderId)
	lock.acquire()
	try:
		order = _getOrder(workOrderId)
		if not order:
			return makeResult('NOT_ELIGIBLE', 'Order no longer exists.', {'workOrderId': workOrderId})

		sourceName = order.get('workOrderSourceName')
		if sourceName and sourceName != 'ERP_MQTT':
			return makeResult('NOT_ELIGIBLE', 'Order source %s is not ERP_MQTT.' % sourceName,
				{'workOrderId': workOrderId})
		statusName = order.get('workOrderStatusName')
		orderNumber = order.get('workOrderName') or 'unknown'

		sentRow = _getMetaData(workOrderId, STRT_SENT_META)
		if sentRow is not None:
			return makeResult('ALREADY_SENT', 'STRT already published for this order.', {
				'workOrderId': workOrderId, 'workOrderName': orderNumber})

		pendingRow = _getMetaData(workOrderId, STRT_PENDING_META)
		if statusName not in ('In Progress', 'Closed'):
			if pendingRow is None or statusName in ('Scheduled', 'Released'):
				return makeResult('NOT_ELIGIBLE', 'Order status %s has not started.' % statusName,
					{'workOrderId': workOrderId})

		messageId = None
		if pendingRow is not None:
			pendingValue = pendingRow.get('metaDataValue')
			messageId = _pendingMessageId(pendingValue)
			if messageId and _waitForLoopback(messageId, 10):
				_setMetaData(workOrderId, STRT_SENT_META, pendingValue)
				getLogger().warn('Pending STRT verified via loopback; marked sent workOrderId=%s workOrderName=%s' %
					(workOrderId, orderNumber))
				return makeResult('ALREADY_SENT', 'STRT already published for this order (verified via loopback).', {
					'workOrderId': workOrderId, 'workOrderName': orderNumber})
			if _pendingAgeSeconds(pendingValue) < 120:
				return makeResult('ERROR', 'STRT publish unconfirmed; awaiting loopback verification.', {
					'workOrderId': workOrderId, 'workOrderName': orderNumber})
			getLogger().warn('Pending STRT unconfirmed after grace period; republishing workOrderId=%s workOrderName=%s' %
				(workOrderId, orderNumber))

		metadata = _orderMetadataValues(workOrderId)
		if not messageId:
			messageId = str(java.util.UUID.randomUUID().toString())
		payload = buildStrtPayload(order, metadata, messageId)
		getLogger().info('STRT start workOrderId=%s workOrderName=%s messageId=%s' %
			(workOrderId, orderNumber, messageId))

		marker = '%s|%s' % (messageId, str(long(system.date.now().getTime())))
		_setMetaData(workOrderId, STRT_PENDING_META, marker)
		config = getConfig()
		try:
			publishToTopic(config['serverName'], config['topicConfirmations'], payload, config['qos'], False)
		except:
			# Keep the pending marker: it is the durable record that this order
			# was started and the key the retry scan searches by (feature 013).
			getLogger().error('STRT publish raised workOrderId=%s workOrderName=%s; pending marker kept for retry' %
				(workOrderId, orderNumber))
			raise

		if not _waitForLoopback(messageId, 15):
			getLogger().error('STRT publish unconfirmed via loopback workOrderId=%s workOrderName=%s; sent marker not set' %
				(workOrderId, orderNumber))
			return makeResult('ERROR', 'STRT publish unconfirmed via loopback.', {
				'workOrderId': workOrderId, 'workOrderName': orderNumber})

		markerResult = _setMetaData(workOrderId, STRT_SENT_META, marker)
		result = makeResult('SUCCESS', 'STRT published.', {
			'workOrderId': workOrderId, 'workOrderName': orderNumber,
			'messageId': messageId, 'topic': config['topicConfirmations'],
			'markerStatus': markerResult['status']})
		getLogger().info('STRT outcome workOrderId=%s workOrderName=%s messageId=%s status=SUCCESS' %
			(workOrderId, orderNumber, messageId))
		return result
	except (Exception, java.lang.Exception), exc:
		reason = _redact(exc, getConfig())
		getLogger().error('STRT failed workOrderId=%s: %s' % (workOrderId, reason))
		return makeResult('ERROR', reason, {'workOrderId': workOrderId})
	finally:
		lock.release()


def retryPendingConfirmations():
	"""Retry COMP publication for closed ERP orders without a sent marker.

	Args:
		None
	Returns:
		dict: Counts of attempted, published, skipped, and failed orders.
	Updated:
		2026-12-15: Initial implementation.
	"""
	applyBrokerConfiguration()
	sourceId = _fieldValue('workOrderSourceId', system.kanoa.order.getProductionOrderSource(
		{'workOrderSourceName': 'ERP_MQTT'}))
	if sourceId is None:
		message = 'ERP_MQTT order source is missing; retry scan skipped.'
		getLogger().warn(message)
		return makeResult('ERROR', message)

	orders = _datasetRows(system.kanoa.order.getProductionOrders({
		'workOrderSourceId': sourceId, 'workOrderStatusName': 'Closed'}))
	counts = {'candidates': len(orders), 'attempted': 0, 'published': 0, 'skipped': 0, 'failed': 0}
	getLogger().info('COMP retry start closedOrders=%s' % counts['candidates'])

	for order in orders:
		workOrderId = order.get('workOrderId')
		if workOrderId is None:
			continue
		if _getMetaData(workOrderId, COMP_SENT_META) is not None:
			counts['skipped'] += 1
			continue
		counts['attempted'] += 1
		result = publishCompletionOnce(workOrderId)
		if result['status'] == 'SUCCESS':
			counts['published'] += 1
		elif result['status'] in ('ALREADY_SENT', 'ALREADY_ATTEMPTED'):
			counts['skipped'] += 1
		else:
			counts['failed'] += 1

	getLogger().info('COMP retry outcome attempted=%s published=%s skipped=%s failed=%s' %
		(counts['attempted'], counts['published'], counts['skipped'], counts['failed']))

	# STRT scan (feature 013): started ERP orders whose start confirmation is
	# still pending (marker written at the start transition) are retried here
	# until loopback-verified. Orders never started have no pending marker
	# and are skipped, so no retroactive STRT is ever sent.
	strtCandidates = []
	for order in _datasetRows(system.kanoa.order.getProductionOrders({'workOrderSourceId': sourceId})):
		if order.get('workOrderStatusName') not in ('In Progress', 'Closed'):
			continue
		candidateId = order.get('workOrderId')
		if candidateId is None:
			continue
		if _getMetaData(candidateId, STRT_SENT_META) is not None:
			continue
		if _getMetaData(candidateId, STRT_PENDING_META) is None:
			continue
		strtCandidates.append(candidateId)
	strtCounts = {'candidates': len(strtCandidates), 'attempted': 0, 'published': 0, 'skipped': 0, 'failed': 0}
	getLogger().info('STRT retry start pendingStarts=%s' % strtCounts['candidates'])
	for candidateId in strtCandidates:
		strtResult = publishStartOnce(candidateId)
		strtCounts['attempted'] += 1
		if strtResult['status'] == 'SUCCESS':
			strtCounts['published'] += 1
		elif strtResult['status'] in ('ALREADY_SENT', 'NOT_ELIGIBLE'):
			strtCounts['skipped'] += 1
		else:
			strtCounts['failed'] += 1
	getLogger().info('STRT retry outcome attempted=%s published=%s skipped=%s failed=%s' %
		(strtCounts['attempted'], strtCounts['published'], strtCounts['skipped'], strtCounts['failed']))

	return makeResult('SUCCESS', 'COMP retry scan finished.', counts)
