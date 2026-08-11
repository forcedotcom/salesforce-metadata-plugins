import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { IntentFlowCanvas } from './components/IntentFlowCanvas';
import type { IntentFlow } from '../types';
import './styles.css';

runPluginAppWhenReady<IntentFlow>({
  pluginName: 'FlowIntent',
  rootClass: 'flow-intent-app',
  render: (data) => <IntentFlowCanvas data={data} />,
  validateData: (data) => (data?.nodes?.length ? null : 'Flow Intent has no nodes'),
});
