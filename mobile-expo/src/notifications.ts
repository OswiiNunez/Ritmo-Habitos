import {Platform} from 'react-native';
import * as N from 'expo-notifications';
import {AndroidImportance,IosAuthorizationStatus,SchedulableTriggerInputTypes} from 'expo-notifications';
import {createNotificationService} from './notification-service.mjs';
N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
const service=createNotificationService({driver:N,platform:Platform.OS,importance:AndroidImportance.HIGH,provisionalStatus:IosAuthorizationStatus.PROVISIONAL,timeIntervalType:SchedulableTriggerInputTypes.TIME_INTERVAL});
export const {granted,permissionState,requestPermission,syncSchedule,testNotification,diagnostics}=service;
