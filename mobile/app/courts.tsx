// Отдельный список доступен также без перехода через главную.
import { RefreshControl, ScrollView } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { C, useTheme } from '../src/theme';
import { api } from '../src/api';
import { useApi, useRefocus } from '../src/useApi';
import { CourtList } from '../src/components/courtList';
import { today } from '../src/dates';
import { upcomingGrid } from '../src/upcoming';

export default function Courts() {
  useTheme();
  const { d } = useLocalSearchParams<{ d?: string }>();
  const q = useApi(api.courts, [], 'courts.catalog');
  const schedule = useApi(upcomingGrid, [], 'schedule.' + today());
  useRefocus(() => { q.refresh(); schedule.refresh() });
  const catalog = (q.data ?? []).map(c => ({
    courtId: c.id, name: c.name, color: c.color, tags: c.tags, photo: c.photos?.[0],
    isFootball: c.isFootball, closed: false, hours: [],
  }));

  return (
    <ScrollView style={{ flex:1, backgroundColor:C.mode === 'dark' ? '#090A10' : C.ink }}
      contentContainerStyle={{ paddingBottom:36 }} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={schedule.pulling}
        onRefresh={() => { schedule.pull(); q.refresh() }} tintColor={C.dim} />}>
      <Stack.Screen options={{ title:'Бронирование' }} />
      <CourtList schedule={schedule} catalog={catalog} initialDate={d} />
    </ScrollView>
  );
}
