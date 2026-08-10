import {
	ICredentialTestFunctions,
	ICredentialsDecrypted,
	IDataObject,
	IHookFunctions,
	INodeCredentialTestResult,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	NodeConnectionTypes,
	NodeOperationError,
} from 'n8n-workflow';

export class FormidableFormsTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Formidable Forms Trigger',
		name: 'formidableFormsTrigger',
		icon: { light: 'file:logo.svg', dark: 'file:logo.dark.svg' },
		group: ['trigger'],
		version: 1,
		description: 'Start a workflow when a Formidable Forms form action triggered',
		subtitle: 'on form action',
		usableAsTool: true,
		defaults: {
			name: 'Formidable Forms',
		},
		inputs: [], // Trigger nodes have no inputs.
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'formidableFormsApi',
				required: true,
				testedBy: 'formidableFormsApiTest',
			},
		],
		webhooks: [
			{
				name: 'default',
				isWebhook: true,
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			}
		],
		properties: []
	}

	/**
	 * The webhook is registered on the Formidable Forms side: the user copies this node's
	 * webhook URL into the n8n form action in their WordPress site. Formidable Forms exposes
	 * no API for n8n to create or remove that form action remotely, so there is nothing to
	 * register, verify, or clean up here. `checkExists` reports the webhook as already present
	 * so n8n never attempts a remote registration it cannot perform.
	 */
	webhookMethods = {
		default: {
			async checkExists( this: IHookFunctions ): Promise<boolean> {
				return true;
			},
			async create( this: IHookFunctions ): Promise<boolean> {
				return true;
			},
			async delete( this: IHookFunctions ): Promise<boolean> {
				return true;
			},
		},
	};

	methods = {
		credentialTest: {
			async formidableFormsApiTest(
				this: ICredentialTestFunctions,
				credential: ICredentialsDecrypted,
			): Promise<INodeCredentialTestResult> {
				const token = ( credential.data as IDataObject ).token as string;
				if ( ! token ) {
					return {
						status: 'Error',
						message: 'Token is required',
					};
				}
				return {
					status: 'OK',
					message: 'Token is set. It will be verified when a webhook request is received.',
				};
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		// Access the raw HTTP request from n8n's webhook context.
		const request = this.getRequestObject();
		if ( ! request.body || ! request.body.event || ! request.body.mapping ) {
			throw new NodeOperationError( this.getNode(), 'Bad Request!', {
				description: 'Request body is missing required fields: event, mapping',
			} );
		}

		const credentials = await this.getCredentials( 'formidableFormsApi' );
		const nodeToken = credentials.token as string;
		if ( nodeToken && request.body.token !== nodeToken ) {
			throw new NodeOperationError( this.getNode(), 'Forbidden!', {
				description: 'The token in the request does not match the token configured in the node',
			} );
		}

		// Default: emit parsed JSON items for downstream nodes via helpers.
		const data = this.helpers.returnJsonArray( request.body as IDataObject[] );

		data[0].json.success = true;

		return {
			workflowData: [data],
		};
	}
}
